import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { getPlatformProxy } from "wrangler";
import { inProcessD1, type TestD1Database } from "./d1.ts";

interface Backend {
  db: TestD1Database;
  close(): Promise<void>;
}

async function workerdD1(): Promise<Backend> {
  const folder = await mkdtemp(join(tmpdir(), "d1-suite-"));
  const configPath = join(folder, "wrangler.jsonc");
  await writeFile(
    configPath,
    JSON.stringify({
      name: "d1-suite",
      compatibility_date: "2026-11-29",
      d1_databases: [{ binding: "DB", database_name: "d1-suite", database_id: "local" }],
    }),
  );
  const platform = await getPlatformProxy<{ DB: TestD1Database }>({
    configPath,
    persist: false,
    remoteBindings: false,
  });
  return {
    db: platform.env.DB,
    async close() {
      await platform.dispose();
      await rm(folder, { recursive: true, force: true });
    },
  };
}

async function testProcessD1(): Promise<Backend> {
  const { db, close } = inProcessD1();
  return { db, close: async () => close() };
}

const schema = [
  "DROP TABLE IF EXISTS children",
  "DROP TABLE IF EXISTS parents",
  "CREATE TABLE parents (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, photo BLOB, score REAL)",
  "CREATE INDEX parents_score ON parents (score)",
  "CREATE TABLE children (id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parents (id))",
];

describe.each([
  ["workerd's D1", workerdD1],
  ["the test process's D1", testProcessD1],
])("%s", (_name, open) => {
  let backend: Backend;
  let db: TestD1Database;
  beforeAll(async () => {
    backend = await open();
    db = backend.db;
  });
  afterAll(() => backend.close());
  beforeEach(async () => {
    await db.batch(schema.map((sql) => db.prepare(sql)));
  });

  test("prepares batch statements when they run, so a batch can index a table it creates", async () => {
    await db.batch([
      db.prepare("CREATE TABLE later (id INTEGER PRIMARY KEY, name TEXT)"),
      db.prepare("CREATE INDEX later_name ON later (name)"),
      db.prepare("INSERT INTO later (name) VALUES ('a')"),
    ]);
    expect(await db.prepare("SELECT count(*) AS rows FROM later").first("rows")).toBe(1);
    await db.prepare("DROP TABLE later").run();
  });

  test("stores booleans as 0 or 1 and returns blobs as arrays of bytes", async () => {
    await db
      .prepare("INSERT INTO parents (name, photo, score) VALUES (?, ?, ?)")
      .bind("ana", new Uint8Array([1, 2, 3]), 1.5)
      .run();
    expect(await db.prepare("SELECT ? AS yes, ? AS no").bind(true, false).first()).toEqual({
      yes: 1,
      no: 0,
    });
    expect(await db.prepare("SELECT photo, score FROM parents").first()).toEqual({
      photo: [1, 2, 3],
      score: 1.5,
    });
  });

  test("allows 100 bound parameters in one query and refuses 101", async () => {
    const query = (count: number) =>
      db
        .prepare(`SELECT ${Array.from({ length: count }, () => "?").join(", ")}`)
        .bind(...Array.from({ length: count }, (_, index) => index))
        .raw();
    expect((await query(100))[0]).toHaveLength(100);
    await expect(query(101)).rejects.toThrow(/^D1_ERROR: too many SQL variables/);
  });

  test("enforces unique and foreign key constraints with D1's error prefix", async () => {
    await db.prepare("INSERT INTO parents (name) VALUES ('ana')").run();
    await expect(db.prepare("INSERT INTO parents (name) VALUES ('ana')").run()).rejects.toThrow(
      /^D1_ERROR: UNIQUE constraint failed: parents\.name/,
    );
    await expect(db.prepare("INSERT INTO children (parent_id) VALUES (42)").run()).rejects.toThrow(
      /^D1_ERROR: FOREIGN KEY constraint failed/,
    );
  });

  test("a batch rolls back every statement when one fails and returns one result per statement", async () => {
    await db.prepare("INSERT INTO parents (name) VALUES ('ana')").run();
    await expect(
      db.batch([
        db.prepare("INSERT INTO parents (name) VALUES ('bia')"),
        db.prepare("INSERT INTO parents (name) VALUES ('ana')"),
      ]),
    ).rejects.toThrow(/^D1_ERROR: UNIQUE constraint failed/);
    expect(await db.prepare("SELECT name FROM parents").raw()).toEqual([["ana"]]);

    const results = await db.batch([
      db.prepare("INSERT INTO parents (name) VALUES (?)").bind("bia"),
      db.prepare("SELECT name FROM parents WHERE name = ?").bind("bia"),
    ]);
    expect(results.map(({ results, meta }) => [results, meta.changes])).toEqual([
      [[], 1],
      [[{ name: "bia" }], 0],
    ]);
    await expect(db.batch([])).rejects.toThrow("D1_ERROR: No SQL statements detected.");
  });

  test("a batch can defer foreign keys to delete a parent before its children", async () => {
    await db.prepare("INSERT INTO parents (id, name) VALUES (1, 'ana')").run();
    await db.prepare("INSERT INTO children (parent_id) VALUES (1)").run();
    await db.batch([
      db.prepare("PRAGMA defer_foreign_keys = ON"),
      db.prepare("DELETE FROM parents"),
      db.prepare("DELETE FROM children"),
    ]);
    expect(await db.prepare("SELECT count(*) AS rows FROM parents").first("rows")).toBe(0);
  });

  test.each(["BEGIN", "SAVEPOINT a"])(
    "refuses %s, since D1 only runs transactions as batches",
    async (sql) => {
      await expect(db.prepare(sql).run()).rejects.toThrow(/^D1_ERROR: /);
    },
  );
});
