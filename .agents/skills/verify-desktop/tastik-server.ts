import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { createTestApp, testOrigin } from "../../../apps/tastik/server/testing.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const { values, positionals } = parseArgs({
  options: { port: { type: "string" } },
  allowPositionals: true,
});
const port = Number(values.port);
const here = `http://127.0.0.1:${port}`;
const [electron, ...electronArgs] = positionals;
if (!electron || !Number.isInteger(port)) {
  throw new Error("Run as tastik-server.ts --port <port> -- <electron> <args…>.");
}

const authTestingPath = createRequire(join(root, "apps/tastik/server/package.json")).resolve(
  "@quintal/auth/testing",
);
const { testIdentityProviders } = (await import(
  pathToFileURL(authTestingPath).href
)) as typeof import("@quintal/auth/testing");

const apple = { clientId: "verify.tastik.web", appBundleIdentifier: "verify.tastik.app" };
const google = { clientId: "verify-tastik.apps.googleusercontent.com", clientSecret: "verify" };
const providers = await testIdentityProviders({
  audiences: { apple: apple.appBundleIdentifier, google: google.clientId },
});
globalThis.fetch = providers.fetch(globalThis.fetch);

const appleKey = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
  "sign",
  "verify",
]);
const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", appleKey.privateKey));
const server = await createTestApp({
  socialSignIn: {
    google,
    apple: {
      ...apple,
      teamId: "VERIFY1234",
      keyId: "VERIFYKEY1",
      privateKey: `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCodePoint(...pkcs8))}\n-----END PRIVATE KEY-----`,
    },
  },
});

const providerHosts = { "accounts.google.com": "google", "appleid.apple.com": "apple" } as const;

async function body(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

function localLocation(location: string) {
  const url = URL.parse(location);
  if (url && url.host in providerHosts) {
    return `${here}/__verify/provider?${new URLSearchParams({ to: url.href })}`;
  }
  return location.startsWith(testOrigin) ? `${here}${location.slice(testOrigin.length)}` : location;
}

async function forward(request: IncomingMessage, response: ServerResponse) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers.set(name, value);
    else if (Array.isArray(value)) for (const one of value) headers.append(name, one);
  }
  headers.set("host", new URL(testOrigin).host);
  if (headers.get("origin")?.startsWith(here)) headers.set("origin", testOrigin);
  const method = request.method ?? "GET";
  const answer = await server.fetch(
    new Request(new URL(request.url ?? "/", testOrigin), {
      method,
      headers,
      body: method === "GET" || method === "HEAD" ? undefined : await body(request),
    }),
  );
  response.statusCode = answer.status;
  answer.headers.forEach((value, name) => {
    if (name === "set-cookie") return;
    response.setHeader(name, name === "location" ? localLocation(value) : value);
  });
  const cookies = answer.headers.getSetCookie();
  if (cookies.length > 0) response.setHeader("set-cookie", cookies);
  response.end(Buffer.from(await answer.arrayBuffer()));
}

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);

function page(response: ServerResponse, title: string, content: string) {
  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${escape(title)}</title></head><body style="font-family:sans-serif;max-width:28rem;margin:4rem auto">
<h1>${escape(title)}</h1>${content}</body></html>`);
}

function providerPage(url: URL, response: ServerResponse) {
  const to = URL.parse(url.searchParams.get("to") ?? "");
  const provider = to && providerHosts[to.host as keyof typeof providerHosts];
  if (!to || !provider) {
    response.statusCode = 400;
    return page(response, "Not a provider address", "");
  }
  const name = provider === "apple" ? "Apple" : "Google";
  page(
    response,
    `Stand-in for ${name}`,
    `<p>verify-desktop answers here instead of ${escape(to.host)}, so no real account is used.</p>
<form action="/__verify/provider/answer" method="get">
<input type="hidden" name="to" value="${escape(to.href)}">
<label>Email <input name="email" type="email" value="ana@example.com"></label>
<p><button name="answer" value="continue">Continue</button>
<button name="answer" value="cancel">Cancel</button></p>
</form>`,
  );
}

function providerAnswer(url: URL, response: ServerResponse) {
  const to = new URL(url.searchParams.get("to") ?? "");
  const provider = providerHosts[to.host as keyof typeof providerHosts];
  const state = to.searchParams.get("state") ?? "";
  const email = url.searchParams.get("email") || "ana@example.com";
  const answer =
    url.searchParams.get("answer") === "cancel"
      ? { error: provider === "apple" ? "user_cancelled_authorize" : "access_denied", state }
      : {
          code: providers.authorizationCode({ subject: `verify-${email}`, email }, provider),
          state,
        };
  if (provider === "google") {
    response.statusCode = 302;
    response.setHeader("location", `/api/auth/callback/google?${new URLSearchParams(answer)}`);
    return response.end();
  }
  const fields = Object.entries(answer)
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${escape(value)}">`)
    .join("");
  page(
    response,
    "Returning from Apple",
    `<form id="answer" action="/api/auth/callback/apple" method="post">${fields}</form>
<script>document.getElementById("answer").submit()</script>`,
  );
}

const http = createServer((request, response) => {
  const url = new URL(request.url ?? "/", here);
  if (url.pathname === "/__verify/provider") return providerPage(url, response);
  if (url.pathname === "/__verify/provider/answer") return providerAnswer(url, response);
  if (url.pathname.startsWith("/__verify/email")) {
    const email = url.searchParams.get("email") ?? "";
    response.setHeader("content-type", "application/json");
    return response.end(JSON.stringify(server.lastEmail(email, "verify_email")?.link ?? null));
  }
  forward(request, response).catch((error: unknown) => {
    console.error(error);
    response.statusCode = 500;
    response.end();
  });
});
http.listen(port, "127.0.0.1");
console.log(`Tastik's test server on ${here}, with stand-in Apple and Google pages`);

const app = spawn(electron, electronArgs, { stdio: "inherit" });
const stop = () => {
  app.kill("SIGTERM");
  http.close();
  void server.dispose();
};
app.on("exit", (code) => {
  stop();
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, stop);
