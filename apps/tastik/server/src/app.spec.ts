import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath, emailConfirmedPath } from "@quintal/auth/server";
import { appsOpeningLink } from "@quintal/auth/testing";
import { testServerRules } from "@quintal/server/rules/testing";
import { appleAppIds, itemCreatedHeader, webCredentialHosts } from "@tastik/contracts";
import { expect, test } from "vitest";
import { createTestApp, testOrigin } from "../testing.ts";
import { createApp, openApiDocument } from "./app.ts";
import { tastik } from "./product.ts";

testServerRules(tastik, {
  fileInServer: new URL("../testing.ts", import.meta.url).href,
  openApiDocument,
  appleAppIds,
  credentialHosts: webCredentialHosts,
  ownPages: ["/.well-known/oauth-protected-resource"],
  jobsRunEvery: 60 * 60 * 1000,
  createTestApp,
});

test.each(["tastik://app", "tastik-preview://app"])(
  "%s may call the API and read whether an item was added",
  async (origin) => {
    const { headers } = await createApp().request("/api/health", { headers: { origin } });
    expect(headers.get("access-control-allow-origin")).toBe(origin);
    expect(headers.get("access-control-expose-headers")).toContain(itemCreatedHeader);
  },
);

const [host, previewHost] = webCredentialHosts;

async function tastikAssociation(server: string) {
  return (await createApp().request(`https://${server}${appleAppSiteAssociationPath}`)).json();
}

test.each(["/app/", "/app/?invited=1", "/app/lists/0b6f3c2e-list"])(
  "a tapped link to %s opens Tastik, or Tastik Preview for Preview's server, instead of the web",
  async (path) => {
    for (const [server, app] of [
      [host, appleAppIds.production],
      [previewHost, appleAppIds.preview],
    ] as const) {
      const association = await tastikAssociation(server);
      expect(appsOpeningLink(association, `https://${server}${path}`)).toEqual([app]);
      expect(association).toMatchObject({ webcredentials: { apps: [app] } });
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
    for (const server of webCredentialHosts) {
      const association = await tastikAssociation(server);
      expect(appsOpeningLink(association, `https://${server}${path}`)).toEqual([]);
    }
  },
);

test("every web app screen other than Your lists and a list stays in the browser", async () => {
  const routeTree = await readFile(
    new URL("../../web/src/routeTree.gen.ts", import.meta.url),
    "utf8",
  );
  const association = await tastikAssociation(host);
  const screens = new Set([...routeTree.matchAll(/fullPath: '([^']+)'/g)].map(([, path]) => path!));
  expect(screens).toContain("/subscribe");
  const opensApp = [...screens].filter(
    (screen) => appsOpeningLink(association, `https://${host}/app${screen}`).length > 0,
  );
  expect(opensApp).toEqual(["/", "/lists/$listId"]);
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
