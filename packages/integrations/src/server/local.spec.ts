import { inspect } from "node:util";
import { describe, expect, test } from "vitest";
import { keepValuesOutOfLogs, reportRequestError, runReportedJob } from "./error-reporting.ts";
import { createLocalServerErrorReporting } from "./local.ts";
import { testServerErrorReporting } from "./suite/index.ts";
import { failedQuery } from "./suite/store.ts";

describe("local server error reporting", () => {
  testServerErrorReporting(() => {
    const lines: string[] = [];
    const { reporting, read } = createLocalServerErrorReporting((line) => lines.push(line));
    return {
      reporting,
      read: async () => read(),
      sent: async () => JSON.stringify({ reports: read(), lines }),
    };
  });
});

test("writes each report to the log, so wrangler dev shows it", () => {
  const lines: string[] = [];
  const { reporting } = createLocalServerErrorReporting((line) => lines.push(line));
  reporting.report(new TypeError("cannot read stock", { cause: new RangeError("D1") }), {
    where: "job",
    task: "doses",
  });
  expect(lines).toEqual(["TypeError in job doses (caused by RangeError)"]);
});

test("a request failure is reported once, with its route pattern and method, never the address", () => {
  const { reporting, read } = createLocalServerErrorReporting(() => {});
  const failure = new Error("D1 is down");
  const request = { method: "PATCH", routePath: "/api/medicines/:medicineId" };
  reportRequestError(reporting, request, failure);
  reportRequestError(reporting, request, failure);
  expect(read()).toEqual([
    { type: "Error", causes: [], where: "request", task: "PATCH /api/medicines/:medicineId" },
  ]);
});

test("a failed job is reported and still fails, so the platform sees it too", async () => {
  const { reporting, read } = createLocalServerErrorReporting(() => {});
  await expect(
    runReportedJob(reporting, "reminders", () => Promise.reject(new Error("Expo is down"))),
  ).rejects.toThrow(Error);
  await expect(runReportedJob(reporting, "doses", () => Promise.resolve(3))).resolves.toBe(3);
  expect(read()).toEqual([{ type: "Error", causes: [], where: "job", task: "reminders" }]);
});

test("a failed query written to the kept logs shows where it failed, never the person's values", async () => {
  const marker = "Losartana-of-ana@example.test";
  const failure = await failedQuery(marker);
  const written: unknown[][] = [];
  const log = {
    error: (...entries: unknown[]) => void written.push(entries),
    warn: (...entries: unknown[]) => void written.push(entries),
  };
  keepValuesOutOfLogs(log);

  log.error("Couldn't clear the reminders of resolved doses", "account-1", failure);
  log.warn("Invalid sign-in", { error: failure });

  expect(written[0]?.slice(0, 2)).toEqual([
    "Couldn't clear the reminders of resolved doses",
    "account-1",
  ]);
  expect(written[0]?.[2]).toMatchObject({ name: "DrizzleQueryError" });
  expect(inspect(written, { depth: null })).not.toContain(marker);
});

test("a failed job ends without the person's values, because the platform keeps its error", async () => {
  const marker = "Losartana-of-ana@example.test";
  const failure = await failedQuery(marker);
  const { reporting } = createLocalServerErrorReporting(() => {});
  const ended = await runReportedJob(reporting, "doses", () => Promise.reject(failure)).catch(
    (error: unknown) => error,
  );
  expect(ended).toMatchObject({ name: "DrizzleQueryError" });
  expect(inspect(ended, { depth: null })).not.toContain(marker);
});
