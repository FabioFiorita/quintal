import { appleAppIds } from "@porcelain/contracts";
import { workerEnvironments } from "@quintal/api/testing";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { appsOpeningLink } from "@quintal/auth/testing";
import { testAccountServerRules } from "@quintal/server/rules/testing";
import { expect, test } from "vitest";
import { pretendCloudflare, testApp } from "../testing.ts";
import { createApp, openApiDocument } from "./app.ts";
import { porcelain } from "./product.ts";

const fileInServer = new URL("../testing.ts", import.meta.url).href;

testAccountServerRules(porcelain, {
  fileInServer,
  openApiDocument,
  createTestApp: () => testApp("https://porcelain.test", pretendCloudflare().hosting),
});

test("a review's link opens the apps, on every server, and any other link stays in the browser", async () => {
  const answer = await createApp().request(appleAppSiteAssociationPath);
  const association: unknown = await answer.json();
  const review = "/app/topics/0b7e3a52-1c4d-4e8f-9a6b-2d5c8f1e7a90/review";
  for (const worker of workerEnvironments(fileInServer)) {
    for (const host of worker.hosts) {
      expect(worker.answers(host, appleAppSiteAssociationPath), host).toBe(true);
      expect(appsOpeningLink(association, `https://${host}${review}`)).toEqual(
        Object.values(appleAppIds),
      );
    }
  }
  for (const path of ["/app/", "/app/link/abc", "/app/sign-in", "/app/reset-password?token=a"]) {
    expect(appsOpeningLink(association, `https://porcelain.test${path}`), path).toEqual([]);
  }
});
