import { expect, test } from "vitest";
import { exampleEventSchemas } from "../testing/index.ts";
import { createLocalAnalytics } from "./local.ts";

test("records an event with only the properties it declares, and refuses any other value", () => {
  const { analytics, read } = createLocalAnalytics(exampleEventSchemas);
  const loose = { screen: "home", email: "ana@example.com" } as const;
  analytics.record("screen_viewed", loose);
  analytics.record("signed_in", {});
  expect(() => analytics.record("screen_viewed", { screen: "elsewhere" as "home" })).toThrow();
  expect(read()).toEqual([
    { event: "screen_viewed", properties: { screen: "home" } },
    { event: "signed_in", properties: {} },
  ]);
});
