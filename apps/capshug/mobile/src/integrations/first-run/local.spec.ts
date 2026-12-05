import { describe } from "vitest";
import { createLocalFirstRun } from "./local.ts";
import { testFirstRun } from "./testing.ts";

describe("local first run", () => {
  testFirstRun(() => createLocalFirstRun().firstRun);
});
