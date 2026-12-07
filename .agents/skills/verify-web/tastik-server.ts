import type { IncomingMessage, ServerResponse } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { createTestApp, testOrigin } from "../../../apps/tastik/server/testing.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "apps/tastik/web");
const { values } = parseArgs({ options: { port: { type: "string" } } });
const port = Number(values.port);

const vitePath = createRequire(join(web, "package.json")).resolve("vite");
const { createServer } = (await import(pathToFileURL(vitePath).href)) as typeof import("vite");
const authTestingPath = createRequire(join(root, "apps/tastik/server/package.json")).resolve(
  "@quintal/auth/testing",
);
const { authenticatorCode } = (await import(
  pathToFileURL(authTestingPath).href
)) as typeof import("@quintal/auth/testing");
const server = await createTestApp();
server.store.subscribeEveryone = false;
let twoFactorSetup: { totpURI: string; backupCodes: string[] } | undefined;
const accounts = new Map<string, string>();
const storeSubscriptions = { "app-store": "app_store", web: "web" } as const;

async function body(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function forward(request: IncomingMessage, response: ServerResponse) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers.set(name, value);
    else if (Array.isArray(value)) for (const one of value) headers.append(name, one);
  }
  headers.set("host", new URL(testOrigin).host);
  if (headers.has("origin")) headers.set("origin", testOrigin);
  const method = request.method ?? "GET";
  const answer = await server.fetch(
    new Request(new URL(request.url ?? "/", testOrigin), {
      method,
      headers,
      body: method === "GET" || method === "HEAD" ? undefined : await body(request),
    }),
  );
  const path = new URL(request.url ?? "/", testOrigin).pathname;
  if (answer.ok && path === "/api/auth/two-factor/enable") {
    twoFactorSetup = (await answer.clone().json()) as typeof twoFactorSetup;
  }
  if (answer.ok && /^\/api\/auth\/sign-(?:up|in)\/email$/.test(path)) {
    const { user } = (await answer.clone().json()) as { user?: { id: string; email: string } };
    if (user) accounts.set(user.email, user.id);
  }
  response.statusCode = answer.status;
  answer.headers.forEach((value, name) => {
    if (name !== "set-cookie") response.setHeader(name, value);
  });
  const cookies = answer.headers.getSetCookie();
  if (cookies.length > 0) response.setHeader("set-cookie", cookies);
  response.end(Buffer.from(await answer.arrayBuffer()));
}

async function control(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? "/", "http://verify");
  response.setHeader("content-type", "application/json");
  if (url.pathname === "/__verify/email") {
    const email = url.searchParams.get("email") ?? "";
    const kind =
      url.searchParams.get("kind") === "reset_password" ? "reset_password" : "verify_email";
    response.end(JSON.stringify(server.lastEmail(email, kind)?.link ?? null));
    return;
  }
  if (url.pathname === "/__verify/authenticator-code") {
    response.end(
      JSON.stringify(twoFactorSetup ? await authenticatorCode(twoFactorSetup.totpURI) : null),
    );
    return;
  }
  if (url.pathname === "/__verify/backup-code") {
    response.end(JSON.stringify(twoFactorSetup?.backupCodes[0] ?? null));
    return;
  }
  if (url.pathname === "/__verify/subscription" && request.method === "POST") {
    const { mode, email, plan } = JSON.parse((await body(request)).toString()) as {
      mode: string;
      email?: string;
      plan?: "yearly" | "monthly" | "free-week";
    };
    if (mode === "app-store" || mode === "web") {
      const accountId = accounts.get(email ?? "");
      if (!accountId) {
        response.statusCode = 404;
        response.end(
          JSON.stringify({ error: `Create or sign in to ${email} on this run's server first.` }),
        );
        return;
      }
      const days = { yearly: 365, monthly: 30, "free-week": 7 }[plan ?? "yearly"];
      const renewsOn = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      server.store.subscribe(
        accountId,
        renewsOn,
        storeSubscriptions[mode],
        plan === "free-week",
        plan === "monthly" ? "monthly" : "yearly",
      );
    } else {
      server.store.reset();
      server.store.subscribeEveryone = mode === "on";
      server.store.unreachable = mode === "unreachable";
    }
    response.end(JSON.stringify({ mode, email }));
    return;
  }
  response.statusCode = 404;
  response.end(JSON.stringify({ error: "unknown verify control" }));
}

const vite = await createServer({
  root: web,
  configFile: join(web, "vite.config.ts"),
  server: { host: "127.0.0.1", port, strictPort: true },
  plugins: [
    {
      name: "tastik-verify-server",
      configureServer(dev) {
        dev.middlewares.use((request, response, next) => {
          const path = request.url ?? "";
          if (path.startsWith("/api/")) return void forward(request, response).catch(next);
          if (path.startsWith("/__verify/")) return void control(request, response).catch(next);
          next();
        });
      },
    },
  ],
});
await vite.listen();
console.log(`Tastik web with main's server on http://127.0.0.1:${port}/app/`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void Promise.all([vite.close(), server.dispose()]).finally(() => process.exit(0));
  });
}
