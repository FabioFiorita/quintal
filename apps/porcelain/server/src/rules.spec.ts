import { testAccountServerRules } from "@quintal/server/rules/testing";
import { pretendCloudflare, testApp } from "../testing.ts";
import { openApiDocument } from "./app.ts";
import { porcelain } from "./product.ts";

testAccountServerRules(porcelain, {
  fileInServer: new URL("../testing.ts", import.meta.url).href,
  openApiDocument,
  createTestApp: () => testApp("https://porcelain.test", pretendCloudflare().hosting),
});
