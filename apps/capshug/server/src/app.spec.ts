import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { appVersionHeader } from "@quintal/api/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { afterAll, expect, test } from "vitest";
import { webCredentialHosts } from "@capshug/contracts";
import { createTestApp } from "../testing.ts";
import { openApiDocument } from "./app.ts";

const server = await createTestApp();
afterAll(() => server.dispose());

test("the server answers its health check under /api", async () => {
  const response = await server.fetch("/api/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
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
    for (const path of [
      "/api/auth/sign-out",
      "/api/auth/revoke-sessions",
      "/api/auth/delete-user",
    ]) {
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
    webcredentials: { apps: ["9QH8M89WF9.com.fabiofiorita.meuMedicamento"] },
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
    environments.map(({ env }) => ({ env, vars: expect.objectContaining(apple) })),
  );
});
