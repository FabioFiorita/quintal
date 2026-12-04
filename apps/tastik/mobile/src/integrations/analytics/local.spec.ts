import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { describe } from "vitest";
import { createAnalytics } from "./events.ts";
import { testAnalytics } from "./testing.ts";

describe("local analytics", () => {
  testAnalytics(() => createLocalAnalytics(createAnalytics));
});
