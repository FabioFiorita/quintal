import { expect, test } from "vitest";
import { screenAnalytics } from "./analytics.ts";

test("a screen's events leave out the ones the app sends on its own, which stay readable in full", () => {
  const entries = [
    { event: "import_checked", properties: {} },
    { event: "signed_in", properties: {} },
  ];
  const analytics = screenAnalytics({ analytics: "real", read: () => entries }, ["import_checked"]);
  expect(analytics.read()).toEqual([{ event: "signed_in", properties: {} }]);
  expect(analytics.readAll()).toEqual(entries);
  expect(analytics.analytics).toBe("real");
});
