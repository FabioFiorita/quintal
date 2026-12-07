import { describe, expect, test } from "vitest";
import { reportRequestError, runReportedJob } from "./error-reporting.ts";
import { createLocalServerErrorReporting } from "./local.ts";
import { testServerErrorReporting } from "./suite/index.ts";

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
  ).rejects.toThrow("Expo is down");
  await expect(runReportedJob(reporting, "doses", () => Promise.resolve(3))).resolves.toBe(3);
  expect(read()).toEqual([{ type: "Error", causes: [], where: "job", task: "reminders" }]);
});
