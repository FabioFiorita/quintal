import { testSubscriptionRoutes } from "@quintal/subscriptions/server/testing";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { expect, test } from "vitest";
import { appleAppIds, phoneOrigins, webCredentialHosts } from "@tastik/contracts";
import { appVersionHeader } from "@quintal/api/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import {
  appOriginHeader,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath, emailConfirmedPath } from "@quintal/auth/server";
import { appsOpeningLink } from "@quintal/auth/testing";
import { createTestApp, testOrigin } from "../testing.ts";
import { createApp, desktopOrigin, openApiDocument } from "./app.ts";

test("the server answers its health check under /api", async () => {
  const response = await createApp().request("/api/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    status: "ok",
    version: appVersion.version,
    commit: "local",
  });
});

test("paths outside /api are not the server's", async () => {
  expect((await createApp().request("/health")).status).toBe(404);
});

test("the committed OpenAPI document matches the routes", async () => {
  const committed = await readFile(new URL("../openapi.json", import.meta.url), "utf8");
  expect(JSON.parse(committed), "Run pnpm openapi:generate").toEqual(openApiDocument());
});

test("lets the desktop app call the API with its token from tastik://app", async () => {
  const response = await createApp().request("/api/lists", {
    method: "OPTIONS",
    headers: {
      origin: desktopOrigin,
      "access-control-request-method": "POST",
      "access-control-request-headers": `authorization, content-type, ${tokenSessionHeader}, ${twoFactorCookieHeader}, ${appVersionHeader}`,
    },
  });
  expect(response.headers.get("access-control-allow-origin")).toBe(desktopOrigin);
  expect(response.headers.get("access-control-allow-methods")?.split(",")).toEqual(
    expect.arrayContaining(["POST", "PUT", "DELETE"]),
  );
  expect(response.headers.get("access-control-allow-headers")?.split(",")).toEqual(
    expect.arrayContaining([
      "authorization",
      tokenSessionHeader,
      twoFactorCookieHeader,
      appVersionHeader,
    ]),
  );
  const signIn = await createApp().request("/api/health", { headers: { origin: desktopOrigin } });
  expect(signIn.headers.get("access-control-expose-headers")).toContain("set-auth-token");
});

test("asks a build older than the minimum to update before it signs in, and still lets it sign out or delete the account", async () => {
  const server = await createTestApp({ appVersion: { version: "5.1.0", minimum: "5.1.0" } });
  try {
    const old = { [appVersionHeader]: "5.0.0", origin: desktopOrigin };
    for (const [method, path] of [
      ["GET", "/api/auth/get-session"],
      ["POST", "/api/auth/sign-in/email"],
      ["POST", "/api/invitations/00000000-0000-4000-8000-000000000000/accept"],
      ["GET", "/api/lists"],
    ] as const) {
      const response = await server.fetch(`${testOrigin}${path}`, { method, headers: old });
      expect(response.status, path).toBe(426);
      expect(await response.json()).toEqual({ error: "app_update_required" });
      expect(response.headers.get("access-control-allow-origin")).toBe(desktopOrigin);
    }
    for (const path of ["/api/auth/sign-out", "/api/auth/delete-user"]) {
      const response = await server.fetch(`${testOrigin}${path}`, {
        method: "POST",
        headers: { ...old, "content-type": "application/json" },
        body: "{}",
      });
      expect(response.status, path).not.toBe(426);
    }
    const current = await server.fetch(`${testOrigin}/api/auth/get-session`, {
      headers: { [appVersionHeader]: "5.1.0" },
    });
    expect(current.status).toBe(200);
  } finally {
    await server.dispose();
  }
});

test("doesn't open the API to other sites", async () => {
  const response = await createApp().request("/api/health", {
    headers: { origin: "https://example.com" },
  });
  expect(response.headers.get("access-control-allow-origin")).toBeNull();
});

test("tells iPhones and iPads that the app shares sign-ins with this site, so AutoFill offers saved passwords", async () => {
  const response = await createApp().request(appleAppSiteAssociationPath);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/json");
  expect(await response.json()).toMatchObject({
    webcredentials: { apps: ["9QH8M89WF9.com.fabiofiorita.Tastik"] },
  });
});

async function tastikAssociation() {
  return (await createApp().request(appleAppSiteAssociationPath)).json();
}

test.each([
  "/app",
  "/app/",
  "/app/?lang=pt-BR",
  "/app/?invited=1",
  "/app/lists/0b6f3c2e-list",
  "/app/lists/abc/",
])("a tapped link to %s opens the Tastik phone app instead of the web", async (path) => {
  for (const host of webCredentialHosts) {
    expect(appsOpeningLink(await tastikAssociation(), `https://${host}${path}`)).toEqual([
      ...appleAppIds,
    ]);
  }
});

const webOnly = [
  "/api/auth/verify-email?token=abc&callbackURL=/app/",
  "/api/auth/reset-password/abc?callbackURL=/app/reset-password",
  "/api/auth/callback/apple",
  "/api/auth/callback/google",
  "/api/auth/sign-in/social",
  "/api/auth/desktop-sign-in/start",
  "/api/auth/desktop-sign-in/finish",
  emailConfirmedPath,
  "/api/mcp",
  "/api/oauth/authorize",
  "/app/connect",
  "/app/subscribe",
  "/app/account",
  "/app/account/",
  "/app/account?tab=subscription",
  "/app/reset-password?token=abc",
  "/app/forgot-password",
  "/app/sign-in",
  "/app/sign-up",
  "/app/verify-email",
  "/app/welcome",
  "/app/lists/",
  "/APP/",
  "/",
  "/pt-BR",
  "/pt-BR/",
  "/privacy",
  "/terms",
  "/support",
  "/assistants",
  "/download",
  "/pt-BR/privacy",
  "/llms.txt",
  "/privacy.md",
  "/sitemap.xml",
  "/robots.txt",
  "/apple-touch-icon.png",
  "/.well-known/apple-app-site-association",
  "/.well-known/oauth-authorization-server",
];

test.each(webOnly)(
  "a tapped link to %s stays in the browser, so sign-in, billing and the site keep working",
  async (path) => {
    for (const host of webCredentialHosts) {
      expect(appsOpeningLink(await tastikAssociation(), `https://${host}${path}`)).toEqual([]);
    }
  },
);

test("every web app screen other than Your lists and a list stays in the browser", async () => {
  const routeTree = await readFile(
    new URL("../../web/src/routeTree.gen.ts", import.meta.url),
    "utf8",
  );
  const association = await tastikAssociation();
  const screens = new Set([...routeTree.matchAll(/fullPath: '([^']+)'/g)].map(([, path]) => path!));
  expect(screens).toContain("/subscribe");
  const opensApp = [...screens].filter(
    (screen) =>
      appsOpeningLink(association, `https://${webCredentialHosts[0]}/app${screen}`).length > 0,
  );
  expect(opensApp).toEqual(["/", "/lists/$listId"]);
});

test("every deployed web-credential host sends the app association to the Worker, not to static assets", () => {
  const environments = workerEnvironments(new URL("../wrangler.jsonc", import.meta.url).href);
  const deployed = environments.flatMap((environment) =>
    environment.hosts
      .filter((host) => webCredentialHosts.some((credentialHost) => credentialHost === host))
      .map((host) => ({
        env: environment.env,
        host,
        answers: environment.answers(host, appleAppSiteAssociationPath),
      })),
  );
  expect(deployed.length).toBeGreaterThan(0);
  expect(deployed).toEqual(deployed.map((entry) => ({ ...entry, answers: true })));
});

test("every environment names the public Apple and Google sign-in IDs, so social sign-in turns on once secrets are set", () => {
  const apple = {
    APPLE_TEAM_ID: "9QH8M89WF9",
    APPLE_CLIENT_ID: "com.fabiofiorita.Tastik.web",
    APPLE_APP_BUNDLE_ID: "com.fabiofiorita.Tastik",
    APPLE_KEY_ID: "5VAALX9Y2D",
    GOOGLE_CLIENT_ID: "209115797759-5tomrg2u0eipa2e6vruoluscmd1dp136.apps.googleusercontent.com",
    GOOGLE_IOS_CLIENT_ID:
      "209115797759-l23gc61gd6761b76asg5ong6sg6jr5nr.apps.googleusercontent.com",
  };
  const environments = workerEnvironments(new URL("../wrangler.jsonc", import.meta.url).href);
  expect(environments.length).toBeGreaterThan(0);
  expect(environments.map(({ env, vars }) => ({ env, vars }))).toEqual(
    environments.map(({ env }) => ({ env, vars: expect.objectContaining(apple) })),
  );
});

test("a request that fails unexpectedly is reported with its route pattern, not its address or account", async () => {
  const server = await createTestApp();
  try {
    const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [tokenSessionHeader]: "true",
        [appOriginHeader]: phoneOrigins[0] ?? "",
      },
      body: JSON.stringify({
        email: "ada@example.com",
        password: "correct horse battery",
        name: "",
      }),
    });
    const token = signUp.headers.get("set-auth-token") ?? "";
    const broken = new Proxy(server.lists, {
      get: () => () => Promise.reject(new Error("D1_ERROR: database is locked")),
    });

    await expect(
      Promise.resolve(
        server.fetchWith({ lists: broken }, `${testOrigin}/api/lists`, {
          headers: { authorization: `Bearer ${token}` },
        }),
      ),
    ).rejects.toThrow("database is locked");
    expect(server.errorReports()).toEqual([
      { type: "Error", causes: [], where: "request", task: "GET /api/lists" },
    ]);
  } finally {
    await server.dispose();
  }
});

test("an AI provider failure is reported for alerting, while hitting the monthly limit is not", async () => {
  const server = await createTestApp();
  try {
    const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [tokenSessionHeader]: "true",
        [appOriginHeader]: phoneOrigins[0] ?? "",
      },
      body: JSON.stringify({
        email: "tastik-ai@example.com",
        password: "correct horse battery",
        name: "",
      }),
    });
    const token = signUp.headers.get("set-auth-token") ?? "";
    const body = JSON.stringify({ id: crypto.randomUUID(), description: "Weekend packing list" });
    const headers = {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      [appOriginHeader]: phoneOrigins[0] ?? "",
    };

    server.ai.unreachable = true;
    const failed = await server.fetch(`${testOrigin}/api/lists/describe-claude-v1`, {
      method: "POST",
      headers,
      body,
    });
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: "ai_failed" });
    expect(server.errorReports()).toEqual([
      { type: "AiError", causes: [], where: "request", task: "POST /api/lists/describe-claude-v1" },
    ]);

    const list = { id: crypto.randomUUID(), name: "Groceries", kind: "simple" };
    const post = (path: string, sent: unknown) =>
      server.fetch(`${testOrigin}/api/lists${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(sent),
      });
    expect((await post("", list)).status).toBe(201);
    for (const path of ["smart-add-claude-v1", "preview-claude-v1"]) {
      const kept = await post(`/${list.id}/items/${path}`, { note: "milk" });
      expect(await kept.json()).toMatchObject({ fallback: true, items: [{ name: "milk" }] });
    }
    expect(server.errorReports().slice(1)).toEqual(
      ["smart-add-claude-v1", "preview-claude-v1"].map((path) => ({
        type: "AiError",
        causes: [],
        where: "request",
        task: `POST /api/lists/:listId/items/${path}`,
      })),
    );

    server.ai.unreachable = false;
    const limited = await server.fetchWith(
      {
        ai: {
          model: server.ai.model,
          usage: {
            claim: () => Promise.resolve(false),
            release: () => Promise.resolve(),
            used: () => Promise.resolve(0),
          },
        },
      },
      `${testOrigin}/api/lists/describe-claude-v1`,
      { method: "POST", headers, body },
    );
    expect(limited.status).toBe(429);
    expect(server.errorReports()).toHaveLength(3);
  } finally {
    await server.dispose();
  }
});

test("production sends server errors to PostHog; development and local runs keep them in the log", () => {
  const keys = Object.fromEntries(
    workerEnvironments(new URL("../wrangler.jsonc", import.meta.url).href).map(({ env, vars }) => [
      env,
      vars["POSTHOG_KEY"],
    ]),
  );
  expect(keys).toEqual({ development: undefined, production: expect.stringMatching(/^phc_/) });
});

testSubscriptionRoutes(() => createTestApp({ appVersion: { version: "2.0.0", minimum: "2.0.0" } }));
