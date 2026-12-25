import { testSubscriptionRoutes } from "@quintal/subscriptions/server/testing";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { workerEnvironments } from "@quintal/api/testing";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { expect, test } from "vitest";
import { webCredentialHosts } from "@capshug/contracts";
import { createTestApp } from "../testing.ts";
import { createApp, openApiDocument } from "./app.ts";

test("the committed OpenAPI document matches the routes", async () => {
  const committed = await readFile(new URL("../openapi.json", import.meta.url), "utf8");
  expect(JSON.parse(committed), "Run pnpm openapi:generate").toEqual(openApiDocument());
});

test("tells iPhones and iPads that the app shares sign-ins with this site, so AutoFill offers saved passwords", async () => {
  const response = await createApp().request(appleAppSiteAssociationPath);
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

testSubscriptionRoutes(() => createTestApp({ appVersion: { version: "2.0.0", minimum: "2.0.0" } }));
