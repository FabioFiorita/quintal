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
