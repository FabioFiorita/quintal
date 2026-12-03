import { describe } from "vitest";
import { createLocalAnalytics } from "./local.ts";
import { testAnalytics } from "./testing.ts";

describe("local analytics", () => {
  testAnalytics(() => createLocalAnalytics());
});
