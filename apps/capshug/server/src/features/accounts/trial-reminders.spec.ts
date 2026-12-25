import { testDatabase } from "@quintal/api/testing";
import { testTrialReminders } from "@quintal/subscriptions/server/testing";
import { afterAll, beforeAll } from "vitest";
import { productTrialEmail } from "@quintal/server";
import { capshug } from "../../product.ts";

let database: Awaited<ReturnType<typeof testDatabase<D1Database>>>;

beforeAll(async () => {
  database = await testDatabase<D1Database>(new URL("../../../index.ts", import.meta.url).href);
});

afterAll(async () => {
  await database.dispose();
});

testTrialReminders(
  "SUB-13: Capshug's reminder before the free week ends, run every minute",
  () => ({
    db: database.db,
    email: productTrialEmail(capshug, "https://capshug.test"),
    step: 60 * 1000,
    clear: () => database.clear(),
  }),
);
