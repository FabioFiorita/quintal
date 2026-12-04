import { describe } from "vitest";
import { createExampleAnalytics, testAnalytics } from "../testing/index.ts";
import { createLocalAnalytics } from "./local.ts";

describe("local analytics", () => {
  testAnalytics(() => createLocalAnalytics(createExampleAnalytics));
});
