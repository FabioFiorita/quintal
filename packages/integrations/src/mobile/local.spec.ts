import { describe } from "vitest";
import { testErrorReporting } from "../testing/index.ts";
import { createLocalErrorReporting } from "./local.ts";

describe("local error reporting", () => {
  testErrorReporting(() => createLocalErrorReporting());
});
