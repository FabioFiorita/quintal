import { testSubscriptionRoutes } from "@quintal/subscriptions/server/testing";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { expect, test } from "vitest";
import { appleAppIds, webCredentialHosts } from "@tastik/contracts";
import { appVersionHeader } from "@quintal/api/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath, emailConfirmedPath } from "@quintal/auth/server";
import { appsOpeningLink } from "@quintal/auth/testing";
import { createTestApp, testOrigin } from "../testing.ts";
import { createApp, openApiDocument } from "./app.ts";
import { desktopOrigin } from "./product.ts";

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

async function tastikAssociation() {
  return (await createApp().request(appleAppSiteAssociationPath)).json();
}

test.each(["/app/", "/app/?invited=1", "/app/lists/0b6f3c2e-list"])(
  "a tapped link to %s opens the Tastik phone app instead of the web",
  async (path) => {
    for (const host of webCredentialHosts) {
      expect(appsOpeningLink(await tastikAssociation(), `https://${host}${path}`)).toEqual([
        ...appleAppIds,
      ]);
    }
  },
);

const webOnly = [
  "/api/auth/verify-email?token=abc&callbackURL=/app/",
  "/api/auth/callback/apple",
  "/api/auth/desktop-sign-in/finish",
  "/api/oauth/authorize",
  "/app/account?tab=subscription",
  "/app/reset-password?token=abc",
  "/app/lists/",
  "/APP/",
  "/",
  "/pt-BR/privacy",
  emailConfirmedPath,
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

test("an AI failure is reported even when what the person typed is kept without it", async () => {
  const server = await createTestApp();
  try {
    const signUp = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
      body: JSON.stringify({
        email: "tastik-ai@example.com",
        password: "correct horse battery",
        name: "",
      }),
    });
    const post = (path: string, sent: unknown) =>
      server.fetch(`${testOrigin}/api/lists${path}`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${signUp.headers.get("set-auth-token")}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(sent),
      });
    const list = { id: crypto.randomUUID(), name: "Groceries", kind: "simple" };
    expect((await post("", list)).status).toBe(201);

    server.ai.unreachable = true;
    for (const path of ["smart-add-v1", "preview-v1"]) {
      const kept = await post(`/${list.id}/items/${path}`, { note: "milk" });
      expect(await kept.json()).toMatchObject({ fallback: true, items: [{ name: "milk" }] });
    }
    expect(server.errorReports()).toEqual(
      ["smart-add-v1", "preview-v1"].map((path) => ({
        type: "AiError",
        causes: [],
        where: "request",
        task: `POST /api/lists/:listId/items/${path}`,
      })),
    );
  } finally {
    await server.dispose();
  }
});

testSubscriptionRoutes(() => createTestApp({ appVersion: { version: "2.0.0", minimum: "2.0.0" } }));
