import { testDatabase } from "@quintal/api/testing";
import { testTrialReminders } from "@quintal/subscriptions/server/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { productTrialEmail } from "@quintal/server";
import { tastik } from "../../product.ts";

let database: Awaited<ReturnType<typeof testDatabase<D1Database>>>;

beforeAll(async () => {
  database = await testDatabase<D1Database>(new URL("../../../index.ts", import.meta.url).href);
});

afterAll(async () => {
  await database.dispose();
});

testTrialReminders("PAY-15: Tastik's reminder before the free week ends, run hourly", () => ({
  db: database.db,
  email: productTrialEmail(tastik, "https://tastik.test"),
  step: 60 * 60 * 1000,
  clear: () => database.clear(),
}));

test("the reminder links to where that subscription is managed", () => {
  const written = (store: "app_store" | "web") =>
    productTrialEmail(tastik, "https://tastik.test").write({
      locale: "en",
      timeZone: "America/Sao_Paulo",
      store,
      endsAt: "2026-12-10T17:30:00.000Z",
    }).text;
  expect(written("app_store")).toContain("https://apps.apple.com/account/subscriptions");
  expect(written("web")).toContain("https://tastik.test/app/account");
});
