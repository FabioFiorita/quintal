import { inspect } from "node:util";
import { testDatabase } from "@quintal/api/testing";
import { testSecret } from "@quintal/server/testing";
import { expect, test, vi } from "vitest";
import worker from "./worker.ts";

const origin = "https://capshug.test";
const address = "ana@example.com";

test("an account email that can't be sent is reported by its kind, without the address", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const { db, dispose } = await testDatabase<D1Database>(import.meta.resolve("../index.ts"));
  const unlimited = { limit: async () => ({ success: true }) };
  const env = {
    DB: db,
    ORIGIN: origin,
    BETTER_AUTH_SECRET: testSecret,
    AUTH_ATTEMPTS: unlimited,
    CHANGES: unlimited,
    CATALOG_SEARCHES: unlimited,
  } as unknown as Env;
  const pending: Promise<unknown>[] = [];
  const signedUp = await worker.fetch(
    new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ email: address, password: "correct horse battery", name: "" }),
    }),
    env,
    { waitUntil: (work) => void pending.push(work) },
  );
  await Promise.allSettled(pending);
  await dispose();

  expect(signedUp.status).toBe(200);
  const reports = logged.mock.calls.map((entries) => inspect(entries));
  expect(reports.filter((report) => report.includes("Error in job verify_email"))).toHaveLength(1);
  expect(reports.join("\n")).not.toContain(address);
});
