import { expect, test } from "vitest";
import type { ErrorReporting } from "./reports.ts";

interface Recorder {
  reporting: ErrorReporting;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testErrorReporting(create: () => Recorder | Promise<Recorder>) {
  test("reports each error with its message, where it happened and whether it was fatal", async () => {
    const { reporting, read } = await create();
    reporting.report(new Error("The list didn't open"), { where: "screen", fatal: false });
    reporting.report("Lost the app", { where: "app", fatal: true });

    await expect.poll(read).toEqual([
      { message: "The list didn't open", where: "screen", fatal: false },
      { message: "Lost the app", where: "app", fatal: true },
    ]);
  });
}
