import { expect, test } from "vitest";
import { z } from "zod";
import { createLocalErrorReporting } from "../error-reporting/local.ts";
import { exampleEventSchemas } from "../testing/index.ts";
import { createLocalAnalytics } from "./local.ts";
import { reportWhile } from "./usage-switch.ts";

test("nothing is counted or reported while the switch is off, or before its choice is known", async () => {
  const counted = createLocalAnalytics(exampleEventSchemas);
  const reported = createLocalErrorReporting(z.object({ where: z.string() }));
  const choice = Promise.withResolvers<boolean>();
  let on: boolean | Promise<boolean> = choice.promise;
  const { analytics, reporting } = reportWhile(() => on, {
    analytics: counted.analytics,
    reporting: reported.reporting,
  });
  const use = () => {
    analytics.record("signed_in", {});
    reporting.report(new Error("The list didn't open."), { where: "screen" });
  };
  const sent = () => [counted.read().length, reported.read().length];

  use();
  expect(sent()).toEqual([0, 0]);
  choice.resolve(false);
  await choice.promise;
  on = false;
  use();
  expect(sent()).toEqual([0, 0]);
  on = Promise.resolve(true);
  use();
  await on;
  on = true;
  use();
  expect(sent()).toEqual([2, 2]);
});
