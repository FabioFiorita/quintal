import { expect, test } from "vitest";
import {
  reportJobError,
  reportRequestError,
  type ServerErrorReporting,
} from "../error-reporting.ts";
import { failedQuery } from "./store.ts";

interface ServerRecorder {
  reporting: ServerErrorReporting;
  read: () => Promise<readonly unknown[]>;
  sent: () => Promise<string>;
}

export function testServerErrorReporting(create: () => ServerRecorder) {
  test("reports each error by its type, its causes' types and where it happened, in whichever order the sends finish", async () => {
    const { reporting, read } = create();
    reporting.report(new TypeError("Ana's stock", { cause: new RangeError("ana@example.test") }), {
      where: "request",
      task: "GET /api/medicines/:medicineId",
    });
    reportJobError(reporting, "doses", "Ana's dose");

    await expect.poll(read).toEqual(
      expect.arrayContaining([
        {
          type: "TypeError",
          causes: ["RangeError"],
          where: "request",
          task: "GET /api/medicines/:medicineId",
        },
        { type: "Error", causes: [], where: "job", task: "doses" },
      ]),
    );
    expect(await read()).toHaveLength(2);
  });

  test("a failed database query reports its type, never its SQL or the person's values", async () => {
    const marker = "Losartana-of-ana@example.test";
    const failure = await failedQuery(marker);
    expect(String(failure)).toContain(marker);
    const { reporting, read, sent } = create();

    reportRequestError(reporting, { method: "POST", routePath: "/api/medicines" }, failure);

    await expect.poll(read).toHaveLength(1);
    const payload = await sent();
    expect(payload).not.toContain(marker);
    expect(payload).not.toMatch(/insert into|UNIQUE constraint/i);
    expect(await read()).toEqual([
      {
        type: "DrizzleQueryError",
        causes: ["Error"],
        where: "request",
        task: "POST /api/medicines",
      },
    ]);
  });

  test("a message that looks like stack frames can't add frames to the report", async () => {
    const marker = "ana@example.test";
    const failure = new Error(`Couldn't save\n    at ${marker} (worker.js:1:1)`);
    const { reporting, read, sent } = create();

    reportJobError(reporting, "reminders", failure);

    await expect.poll(read).toHaveLength(1);
    expect(await sent()).not.toContain(marker);
  });
}
