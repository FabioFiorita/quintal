import { describe } from "vitest";
import { createLocalFiles } from "./local.ts";
import { testFiles } from "./testing.ts";

describe("local files", () => {
  testFiles(() => createLocalFiles());
});
