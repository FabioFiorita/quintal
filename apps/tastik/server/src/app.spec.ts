import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { expect, test } from "vitest";
import { webCredentialHosts } from "@tastik/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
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
      "access-control-request-headers": `authorization, content-type, ${tokenSessionHeader}, ${twoFactorCookieHeader}`,
    },
  });
  expect(response.headers.get("access-control-allow-origin")).toBe(desktopOrigin);
  expect(response.headers.get("access-control-allow-methods")?.split(",")).toEqual(
    expect.arrayContaining(["POST", "PUT", "DELETE"]),
  );
  expect(response.headers.get("access-control-allow-headers")?.split(",")).toEqual(
    expect.arrayContaining(["authorization", tokenSessionHeader, twoFactorCookieHeader]),
  );
  const signIn = await createApp().request("/api/health", { headers: { origin: desktopOrigin } });
  expect(signIn.headers.get("access-control-expose-headers")).toContain("set-auth-token");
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
  expect(await response.json()).toEqual({
    webcredentials: { apps: ["9QH8M89WF9.com.fabiofiorita.Tastik"] },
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
