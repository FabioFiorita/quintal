import { testSubscriptionRoutes } from "@quintal/subscriptions/server/testing";
import appVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { appVersionHeader } from "@quintal/api/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { afterAll, expect, test } from "vitest";
import { webCredentialHosts } from "@capshug/contracts";
import { createTestApp, testOrigin } from "../testing.ts";
import { openApiDocument } from "./app.ts";
import { medicineStore } from "./features/medicines/store.ts";

const server = await createTestApp();
afterAll(() => server.dispose());

test("the server answers its health check under /api", async () => {
  const response = await server.fetch("/api/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    status: "ok",
    version: appVersion.version,
    commit: "local",
  });
});

test("paths outside /api are not the server's", async () => {
  expect((await server.fetch("/")).status).toBe(404);
  expect((await server.fetch("/health")).status).toBe(404);
});

test("the committed OpenAPI document matches the routes", async () => {
  const committed = await readFile(new URL("../openapi.json", import.meta.url), "utf8");
  expect(JSON.parse(committed), "Run pnpm openapi:generate").toEqual(openApiDocument());
});

test("asks a build older than the minimum to update before it signs in, and still lets it sign out or delete the account", async () => {
  const raised = await createTestApp({ appVersion: { version: "6.1.0", minimum: "6.1.0" } });
  try {
    const old = { [appVersionHeader]: "6.0.0" };
    for (const [method, path] of [
      ["GET", "/api/auth/get-session"],
      ["POST", "/api/auth/sign-in/email"],
      ["GET", "/api/medicines"],
    ] as const) {
      const response = await raised.fetch(path, { method, headers: old });
      expect(response.status, path).toBe(426);
      expect(await response.json()).toEqual({ error: "app_update_required" });
    }
    for (const path of ["/api/auth/sign-out", "/api/auth/delete-user"]) {
      const response = await raised.fetch(path, {
        method: "POST",
        headers: { ...old, "content-type": "application/json" },
        body: "{}",
      });
      expect(response.status, path).not.toBe(426);
    }
    expect(
      (await raised.fetch("/api/auth/get-session", { headers: { [appVersionHeader]: "6.1.0" } }))
        .status,
    ).toBe(200);
  } finally {
    await raised.dispose();
  }
});

test("names the sign-in headers for CORS but opens the API to no other site", async () => {
  const response = await server.fetch("/api/auth/sign-in/email", {
    method: "OPTIONS",
    headers: {
      origin: "https://example.com",
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type",
    },
  });
  expect(response.headers.get("access-control-allow-origin")).toBeNull();
  expect(response.headers.get("access-control-allow-headers")?.split(",")).toEqual([
    "authorization",
    "content-type",
    tokenSessionHeader,
    twoFactorCookieHeader,
  ]);
  expect(response.headers.get("access-control-expose-headers")?.split(",")).toEqual([
    "set-auth-token",
    twoFactorCookieHeader,
  ]);
});

test("tells iPhones and iPads that the app shares sign-ins with this site, so AutoFill offers saved passwords", async () => {
  const response = await server.fetch(appleAppSiteAssociationPath);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/json");
  expect(await response.json()).toEqual({
    webcredentials: {
      apps: [
        "9QH8M89WF9.com.fabiofiorita.meuMedicamento",
        "9QH8M89WF9.com.fabiofiorita.capshug.preview",
      ],
    },
  });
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
    APPLE_CLIENT_ID: "com.fabiofiorita.meuMedicamento",
    APPLE_APP_BUNDLE_ID: "com.fabiofiorita.meuMedicamento",
    APPLE_KEY_ID: "5JF94Y8MTS",
    GOOGLE_CLIENT_ID: "986081474354-qpq12hgg0j4vo4lrg6nb60ogvuqscutm.apps.googleusercontent.com",
    GOOGLE_IOS_CLIENT_ID:
      "986081474354-pvfqh1fqjr8f8v67erqbcnaa7g467aev.apps.googleusercontent.com",
  };
  const environments = workerEnvironments(new URL("../wrangler.jsonc", import.meta.url).href);
  expect(environments.length).toBeGreaterThan(0);
  expect(environments.map(({ env, vars }) => ({ env, vars }))).toEqual(
    environments.map(({ env }) => ({
      env,
      vars: expect.objectContaining(
        env === "development"
          ? { ...apple, APPLE_APP_BUNDLE_ID: "com.fabiofiorita.capshug.preview" }
          : apple,
      ),
    })),
  );
});

test("a request that fails unexpectedly is reported with its route pattern, not its address or account", async () => {
  const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email: "ana@example.com", password: "correct horse battery", name: "" }),
  });
  const token = signUp.headers.get("set-auth-token") ?? "";
  const medicineId = crypto.randomUUID();
  const broken = new Proxy(medicineStore(server.db), {
    get: () => () => Promise.reject(new Error("D1_ERROR: database is locked")),
  });
  const before = server.errorReports().length;

  await expect(
    Promise.resolve(
      server.fetchWith(
        { medicines: broken },
        `${testOrigin}/api/medicines/${medicineId}/activity`,
        {
          headers: { authorization: `Bearer ${token}` },
        },
      ),
    ),
  ).rejects.toThrow("database is locked");
  expect(server.errorReports().slice(before)).toEqual([
    {
      type: "Error",
      causes: [],
      where: "request",
      task: "GET /api/medicines/:medicineId/activity",
    },
  ]);
});

test("an AI provider failure is reported for alerting, while hitting the monthly limit is not", async () => {
  const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({
      email: "ai-errors@example.com",
      password: "correct horse battery",
      name: "",
    }),
  });
  const token = signUp.headers.get("set-auth-token") ?? "";
  const requestInit = {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ text: "Losartana 50 mg at 8am", region: "BR" }),
  };

  const before = server.errorReports().length;
  server.ai.unreachable = true;
  try {
    const failed = await server.fetch(`${testOrigin}/api/medicines/drafts`, requestInit);
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: "ai_failed" });
  } finally {
    server.ai.unreachable = false;
  }
  expect(server.errorReports().slice(before)).toEqual([
    {
      type: "AiError",
      causes: [],
      where: "request",
      task: "POST /api/medicines/drafts",
    },
  ]);

  const beforeLimit = server.errorReports().length;
  const limited = await server.fetchWith(
    {
      ai: {
        model: server.ai.model,
        usage: {
          claim: () => Promise.resolve(false),
          release: () => Promise.resolve(),
          used: () => Promise.resolve(0),
        },
        monthlyLimit: 0,
        now: () => "2026-12-14T12:00:00.000Z",
      },
    },
    `${testOrigin}/api/medicines/drafts`,
    requestInit,
  );
  expect(limited.status).toBe(429);
  expect(server.errorReports().slice(beforeLimit)).toEqual([]);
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
