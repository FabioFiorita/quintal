import type { Greeting } from "@hello/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "../../../scripts/migrations.ts";
import { createApp } from "../../app.ts";
import { greetingStore } from "./store.ts";

const app = createApp();
const createdAt = "2026-01-01T00:00:00.000Z";
let platform: Awaited<ReturnType<typeof getPlatformProxy<Env>>> | undefined;
let nextId: number;
let now: string;

function request(path: string, init?: RequestInit) {
  if (!platform) throw new Error("Local D1 setup failed");
  return app.request(path, init, {
    greetings: greetingStore(platform.env.DB),
    newId: () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`,
    now: () => now,
  });
}

function post(body: string) {
  return request("/greetings", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

beforeAll(async () => {
  platform = await getPlatformProxy<Env>({ persist: false, remoteBindings: false });
  const db = platform.env.DB;
  for (const migration of await readMigrations()) {
    const statements = migration.split("--> statement-breakpoint").filter((sql) => sql.trim());
    await db.batch(statements.map((sql) => db.prepare(sql)));
  }
});

beforeEach(async () => {
  await platform?.env.DB.prepare("DELETE FROM greetings").run();
  nextId = 0;
  now = createdAt;
});

afterAll(async () => {
  await platform?.dispose();
});

test("health reports that the app is running", async () => {
  const response = await app.request("/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("creates a normalized greeting and lists the persisted record", async () => {
  const response = await post(JSON.stringify({ name: `  Ada${" ".repeat(80)}\tLovelace\n ` }));
  expect(response.status).toBe(201);
  const greeting = await response.json();
  expect(greeting).toEqual({
    id: "00000000-0000-4000-8000-000000000001",
    name: "Ada Lovelace",
    message: "Hello, Ada Lovelace!",
    createdAt,
  });

  const list = await request("/greetings");
  expect(list.status).toBe(200);
  expect(await list.json()).toEqual([greeting]);
});

test.each([
  ["a blank name", JSON.stringify({ name: " \t " })],
  ["an 81-character name", JSON.stringify({ name: "a".repeat(81) })],
  ["malformed JSON", "{"],
])("rejects %s without creating a greeting", async (_case, body) => {
  const response = await post(body);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "invalid_greeting" });
  expect(await (await request("/greetings")).json()).toEqual([]);
});

test("returns the 50 newest by timestamp, with later inserts first when timestamps tie", async () => {
  const names = Array.from({ length: 50 }, (_, i) => `Guest ${i}`);
  now = "2026-01-01T00:00:01.000Z";
  const latest = "a".repeat(80);
  expect((await post(JSON.stringify({ name: latest }))).status).toBe(201);
  now = createdAt;
  for (const name of names) {
    expect((await post(JSON.stringify({ name }))).status).toBe(201);
  }

  const response = await request("/greetings");
  expect(response.status).toBe(200);
  const greetings = await response.json<Greeting[]>();
  expect(greetings.map(({ name }) => name)).toEqual([latest, ...names.slice(1).reverse()]);
});
