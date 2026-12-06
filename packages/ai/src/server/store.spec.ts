import { emptyTestDatabase } from "@quintal/api/testing";
import { user } from "@quintal/auth/server";
import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { memoryAiUsageStore } from "./local.ts";
import { aiUsageStore } from "./store.ts";
import { aiUsage } from "./tables.ts";
import { testAiUsageStore } from "./testing.ts";

const accounts = ["account-1", "account-2"];

const database = emptyTestDatabase<Parameters<typeof aiUsageStore>[0]>();
const db = database.db;

beforeAll(async () => {
  const tables = await generateSQLiteMigration(
    await generateSQLiteDrizzleJson({}),
    await generateSQLiteDrizzleJson({ user, aiUsage }),
  );
  await database.migrate(tables);
});

beforeEach(async () => {
  await db.batch([
    db.prepare("DELETE FROM ai_usage"),
    db.prepare("DELETE FROM user"),
    ...accounts.map((id) =>
      db
        .prepare(
          "INSERT INTO user (id, name, email, created_at, updated_at) VALUES (?, ?, ?, 0, 0)",
        )
        .bind(id, id, `${id}@example.com`),
    ),
  ]);
});

afterAll(() => database.dispose());

testAiUsageStore("the D1 AI usage store", async () => aiUsageStore(db));

testAiUsageStore("the in-memory AI usage store", async () => memoryAiUsageStore());

test("deleting an account deletes its AI usage", async () => {
  const usage = aiUsageStore(db);
  await usage.claim("account-1", "2026-12", 5);
  await db.prepare("DELETE FROM user WHERE id = ?").bind("account-1").run();
  const { results } = await db.prepare("SELECT * FROM ai_usage").all();
  expect(results).toEqual([]);
});
