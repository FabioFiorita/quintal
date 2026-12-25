import { memoryOfflineStorage } from "@quintal/api/client/testing";
import { describe } from "vitest";
import { cacheTests } from "./cache-testing.ts";
import { clientTest, type FreshClient } from "./client-testing.ts";
import { itemChangeTests } from "./item-changes-testing.ts";
import { itemTests } from "./items-testing.ts";
import { listTests } from "./lists-testing.ts";
import { searchTests } from "./search-testing.ts";
import { tagTests } from "./tags-testing.ts";

export { v4Seed } from "../../imports/adapters/fixtures.ts";
export { onePixelPng, testLimits } from "./client-testing.ts";
export { testFileTransport, type FileServer } from "./file-transport-testing.ts";

export type TestStorage = ReturnType<typeof memoryOfflineStorage>;

export function testTastikClient(name: string, freshClient: FreshClient) {
  describe(name, () => {
    const test = clientTest(freshClient);
    listTests(test);
    itemTests(test);
    itemChangeTests(test);
    tagTests(test);
    searchTests(test);
    cacheTests(test, memoryOfflineStorage("tastik"));
  });
}
