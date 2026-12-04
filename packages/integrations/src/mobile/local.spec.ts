import { describe } from "vitest";
import { createExampleAnalytics, testAnalytics, testErrorReporting } from "../testing/index.ts";
import { createLocalAnalytics, createLocalErrorReporting } from "./local.ts";

describe("local error reporting", () => {
  testErrorReporting(() => createLocalErrorReporting());
});

describe("local analytics", () => {
  testAnalytics(() => createLocalAnalytics(createExampleAnalytics));
});
