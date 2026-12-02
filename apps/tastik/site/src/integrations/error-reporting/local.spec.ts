import { describe } from "vitest";
import { createLocalErrorReporting } from "./local.ts";
import { testErrorReporting } from "./testing.ts";

describe("local error reporting", () => {
  testErrorReporting(() => createLocalErrorReporting());
});
