import { expect, test } from "vitest";
import { createExampleAnalytics } from "../testing/index.ts";
import { keepReportingOnDevice } from "./kept-on-device.ts";

const example = { name: "Example", key: undefined, createAnalytics: createExampleAnalytics };

test("logs error reports and review requests instead of sending them", async () => {
  const logged: unknown[] = [];
  const { reporting, review } = keepReportingOnDevice({
    ...example,
    log: (kind, entry) => logged.push([kind, entry]),
  });
  reporting.report(new Error("broken"), { where: "screen", fatal: false });
  expect(await review.isAvailable()).toBe(true);
  await review.requestReview();
  expect(logged).toEqual([
    ["ERROR", { message: "broken", where: "screen", fatal: false }],
    ["REVIEW_REQUESTED", { requests: 1 }],
  ]);
});

test("refuses a PostHog key, naming the product's setting", () => {
  expect(() => keepReportingOnDevice({ ...example, key: "phc_example" })).toThrow(
    "EXPO_PUBLIC_EXAMPLE_INTEGRATIONS=development",
  );
});
