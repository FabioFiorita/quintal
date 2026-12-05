import { describe } from "vitest";
import { createLocalSharing } from "./local.ts";
import { testFileSharing } from "./testing.ts";

describe("local file sharing", () => {
  testFileSharing(() => createLocalSharing());
});
