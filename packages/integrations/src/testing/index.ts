import { expect, test } from "vitest";
import { z } from "zod";
import type { ErrorReporting } from "../error-reporting/reports.ts";

interface Recorder {
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testErrorReporting<Context extends object>(
  create: () =>
    | (Recorder & { reporting: ErrorReporting<Context> })
    | Promise<Recorder & { reporting: ErrorReporting<Context> }>,
  [first, second]: readonly [Context, Context],
  destination: "local" | "posthog",
) {
  test("reports each error with its context and keeps messages local", async () => {
    const { reporting, read } = await create();
    reporting.report(new Error("The screen didn't open"), first);
    reporting.report("Lost the connection", second);

    const details = (message: string) =>
      destination === "local" ? { message } : { type: "Error", message: undefined };
    await expect.poll(read).toEqual([
      { ...details("The screen didn't open"), ...first },
      { ...details("Lost the connection"), ...second },
    ]);
  });
}

export const exampleEventSchemas = {
  screen_viewed: z.object({ screen: z.enum(["home", "settings"]) }),
  signed_in: z.object({}),
};

type ExampleEntry =
  | { event: "screen_viewed"; properties: z.infer<typeof exampleEventSchemas.screen_viewed> }
  | { event: "signed_in"; properties: z.infer<typeof exampleEventSchemas.signed_in> };

export function createExampleAnalytics(record: (entry: ExampleEntry) => void) {
  return {
    screenViewed: (screen: "home" | "settings") =>
      record({
        event: "screen_viewed",
        properties: exampleEventSchemas.screen_viewed.parse({ screen }),
      }),
    signedIn: () =>
      record({ event: "signed_in", properties: exampleEventSchemas.signed_in.parse({}) }),
  };
}

type ExampleAnalytics = ReturnType<typeof createExampleAnalytics>;

export function testAnalytics(
  create: () =>
    | (Recorder & { analytics: ExampleAnalytics })
    | Promise<Recorder & { analytics: ExampleAnalytics }>,
) {
  test("records each declared event with its properties, in order", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed("home");
    analytics.signedIn();
    analytics.screenViewed("settings");

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "home" } },
      { event: "signed_in", properties: {} },
      { event: "screen_viewed", properties: { screen: "settings" } },
    ]);
  });
}
