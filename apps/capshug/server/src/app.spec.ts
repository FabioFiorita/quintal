import { appleAppIds, webCredentialHosts } from "@capshug/contracts";
import { wording } from "@capshug/i18n";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { testServerRules } from "@quintal/server/rules/testing";
import { expect, test } from "vitest";
import { createTestApp } from "../testing.ts";
import { createApp, openApiDocument } from "./app.ts";
import { capshug } from "./product.ts";

testServerRules(capshug, {
  fileInServer: new URL("../testing.ts", import.meta.url).href,
  openApiDocument,
  appleAppIds,
  credentialHosts: webCredentialHosts,
  ownPages: ["/reset-password"],
  jobsRunEvery: 60 * 1000,
  createTestApp,
});

test("shares sign-ins with this site, so AutoFill offers saved passwords, and takes over none of its links", async () => {
  const [host, previewHost] = webCredentialHosts;
  for (const [server, app] of [
    [host, appleAppIds.production],
    [previewHost, appleAppIds.preview],
  ]) {
    const association = await createApp().request(
      `https://${server}${appleAppSiteAssociationPath}`,
    );
    expect(await association.json(), server).toEqual({ webcredentials: { apps: [app] } });
  }
});

test("answers the link of the reset email with Capshug's page", async () => {
  const page = await createApp().request("/reset-password?token=abc", {
    headers: { "accept-language": "pt-BR" },
  });
  expect(await page.text()).toContain(wording["pt-BR"]["reset.title"]);
});
