import { expect, test } from "vitest";
import type { ErrorReporting } from "./reports.ts";

interface Recorder {
  reporting: ErrorReporting;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testErrorReporting(create: () => Recorder | Promise<Recorder>) {
  test("reports each error with its message and where it happened", async () => {
    const { reporting, read } = await create();
    reporting.report(new Error("The list didn't open"), "page");
    reporting.report("Lost the page", "promise");

    await expect.poll(read).toEqual([
      { message: "The list didn't open", where: "page" },
      { message: "Lost the page", where: "promise" },
    ]);
  });
}
