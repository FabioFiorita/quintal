import { describe, expect, test } from "vitest";
import { testErrorReporting } from "../testing/index.ts";
import { reportRequestError, runReportedJob } from "./error-reporting.ts";
import { createLocalServerErrorReporting } from "./local.ts";

const serverContexts = [
  { where: "request", task: "GET /api/medicines/:id" },
  { where: "job", task: "doses" },
] as const;

describe("local server error reporting", () => {
  testErrorReporting(() => createLocalServerErrorReporting(() => {}), serverContexts);
});

test("writes each report to the log, so wrangler dev shows it", () => {
  const lines: string[] = [];
  const { reporting } = createLocalServerErrorReporting((line) => lines.push(line));
  reporting.report(new TypeError("cannot read stock"), { where: "job", task: "doses" });
  expect(lines).toEqual(["Error in job doses: TypeError: cannot read stock"]);
});

test("a request failure is reported once, with its route pattern and method, never the address", () => {
  const { reporting, read } = createLocalServerErrorReporting(() => {});
  const failure = new Error("D1 is down");
  const request = { method: "PATCH", routePath: "/api/medicines/:medicineId" };
  reportRequestError(reporting, request, failure);
  reportRequestError(reporting, request, failure);
  expect(read()).toEqual([
    { message: "D1 is down", where: "request", task: "PATCH /api/medicines/:medicineId" },
  ]);
});

test("a failed job is reported and still fails, so the platform sees it too", async () => {
  const { reporting, read } = createLocalServerErrorReporting(() => {});
  await expect(
    runReportedJob(reporting, "reminders", () => Promise.reject(new Error("Expo is down"))),
  ).rejects.toThrow("Expo is down");
  await expect(runReportedJob(reporting, "doses", () => Promise.resolve(3))).resolves.toBe(3);
  expect(read()).toEqual([{ message: "Expo is down", where: "job", task: "reminders" }]);
});
