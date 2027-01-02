import { accountServers, appIds, appleAppIds } from "@porcelain/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { appsOpeningLink } from "@quintal/auth/testing";
import { testAccountServerRules } from "@quintal/server/rules/testing";
import { expect, test } from "vitest";
import { pretendCloudflare, testApp } from "../testing.ts";
import { createApp, openApiDocument } from "./app.ts";
import { assetLinksPath } from "./http/asset-links.ts";
import { porcelain } from "./product.ts";

const fileInServer = new URL("../testing.ts", import.meta.url).href;

testAccountServerRules(porcelain, {
  fileInServer,
  openApiDocument,
  createTestApp: () => testApp("https://porcelain.test", pretendCloudflare().hosting),
});

test("a review's link opens the server's own app, and any other link stays in the browser", async () => {
  const review = "/app/topics/0b7e3a52-1c4d-4e8f-9a6b-2d5c8f1e7a90/review";
  const elsewhere = ["/app/", "/app/link/abc", "/app/sign-in", "/app/reset-password?token=a"];
  for (const worker of workerEnvironments(fileInServer)) {
    for (const host of worker.hosts) {
      const server = `https://${host}`;
      expect(worker.answers(host, appleAppSiteAssociationPath), host).toBe(true);
      const answer = await createApp().request(`${server}${appleAppSiteAssociationPath}`);
      const association: unknown = await answer.json();
      const app = appleAppIds[server === accountServers.production ? "production" : "preview"];
      expect(appsOpeningLink(association, `${server}${review}`), host).toEqual([app]);
      expect(appsOpeningLink(association, `${server}/open/abc`), host).toEqual([app]);
      for (const path of elsewhere) {
        expect(appsOpeningLink(association, `${server}${path}`), path).toEqual([]);
      }
    }
  }
});

test("Android learns from every server that the app on Google Play opens its links", async () => {
  const places = workerEnvironments(fileInServer).flatMap((worker) =>
    worker.hosts.map((host) => ({ worker, host })),
  );
  for (const { worker, host } of places) {
    expect(worker.answers(host, assetLinksPath), host).toBe(true);
    const answer = await createApp().request(`https://${host}${assetLinksPath}`);
    expect(answer.headers.get("content-type")).toContain("application/json");
    expect(await answer.json()).toEqual([
      expect.objectContaining({
        target: expect.objectContaining({ package_name: appIds.production }),
      }),
    ]);
  }
});
