import { describe } from "vitest";
import { createLocalReleases } from "./local.ts";
import { testMacReleases } from "./testing.ts";

describe("local releases", () => {
  testMacReleases(createLocalReleases);
});
