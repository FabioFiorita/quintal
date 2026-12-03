import { expect, test } from "vitest";
import type { ErrorReporting } from "./reports.ts";

interface Recorder {
  reporting: ErrorReporting;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testErrorReporting(create: () => Recorder | Promise<Recorder>) {
  test("reports each error with its message, where it happened and the screen", async () => {
    const { reporting, read } = await create();
    reporting.report(new Error("The list didn't open"), { where: "screen", screen: "lists" });
    reporting.report("Lost the connection", { where: "promise", screen: "unknown" });

    await expect.poll(read).toEqual([
      { message: "The list didn't open", where: "screen", screen: "lists" },
      { message: "Lost the connection", where: "promise", screen: "unknown" },
    ]);
  });
}
