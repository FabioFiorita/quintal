import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { createLocalRevenueCat } from "@quintal/subscriptions/server";
import { expect, test } from "vitest";
import { runJobs, type JobServices, type ServerJob } from "./jobs.ts";
import type { ServerProduct } from "./product.ts";

function setup() {
  const ran: string[] = [];
  const errors = createLocalServerErrorReporting(() => {});
  const job = (name: string, cron?: string): ServerJob => ({
    name,
    cron,
    run: async () => {
      ran.push(name);
      if (name === "doses") throw new Error("the database is locked");
    },
  });
  const jobs = [job("doses"), job("catalog", "0 6 * * *"), job("reminders")];
  const services = {
    db: {},
    origin: "https://example.test",
    revenueCat: createLocalRevenueCat().revenueCat,
    sendEmail: async () => {},
    reporting: errors.reporting,
    now: () => "2026-12-04T10:00:00.000Z",
  } as JobServices;
  return {
    ran,
    failed: () => errors.read().map(({ task }) => task),
    run: (cron: string) =>
      runJobs({ soldOnWeb: null } as ServerProduct, jobs, { cron, ...services }),
  };
}

test("runs the jobs in order and always the trial reminders, and one that fails stops no other", async () => {
  const { ran, failed, run } = setup();
  await expect(run("* * * * *")).rejects.toThrow(Error);
  expect(ran).toEqual(["doses", "reminders"]);
  expect(failed()).toEqual(["doses", "trial-reminders"]);
});

test("runs a job that has its own time alone, at that time", async () => {
  const { ran, failed, run } = setup();
  await run("0 6 * * *");
  expect(ran).toEqual(["catalog"]);
  expect(failed()).toEqual([]);
});
