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

  test.each([
    [undefined, "Type 'undefined' not supported for value 'undefined'"],
    [{ a: 1 }, "Type 'object' not supported for value '[object Object]'"],
    [10n, "Type 'bigint' not supported for value '10'"],
  ])("refuses to bind %s", (value, message) => {
    expect(() => db.prepare("SELECT ? AS value").bind(value)).toThrow(`D1_TYPE_ERROR: ${message}`);
  });

  test("reads numbered parameters by position", async () => {
    expect(await db.prepare("SELECT ?2 AS b, ?1 AS a").bind("x", "y").first()).toEqual({
      b: "y",
      a: "x",
    });
  });

  test.each([
    ["too few", [1]],
    ["too many", [1, 2, 3]],
  ])("refuses %s parameters", async (_count, values) => {
    await expect(
      db
        .prepare("SELECT ?, ?")
        .bind(...values)
        .all(),
    ).rejects.toThrow("D1_ERROR: Wrong number of parameter bindings for SQL query.");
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

  test("first returns the first row, one of its columns, or null", async () => {
    await db.prepare("INSERT INTO parents (name) VALUES ('ana'), ('bia')").run();
    const query = db.prepare("SELECT name, score FROM parents ORDER BY name");
    expect(await query.first()).toEqual({ name: "ana", score: null });
    expect(await query.first("name")).toBe("ana");
    await expect(query.first("missing")).rejects.toThrow(
      "D1_COLUMN_NOTFOUND: Column not found (missing)",
    );
    expect(await db.prepare("SELECT name FROM parents WHERE id = 99").first()).toBeNull();
  });

  test("all keeps the last of two columns with one name, and raw keeps both", async () => {
    const query = db.prepare("SELECT 1 AS a, 2 AS a");
    expect((await query.all()).results).toEqual([{ a: 2 }]);
    expect(await query.raw()).toEqual([[1, 2]]);
    expect(await db.prepare("SELECT 1 AS a, 2 AS b").raw({ columnNames: true })).toEqual([
      ["a", "b"],
      [1, 2],
    ]);
  });

  test("run reports the changed rows and the last inserted row", async () => {
    const inserted = await db.prepare("INSERT INTO parents (name) VALUES ('ana'), ('bia')").run();
    expect(inserted).toMatchObject({
      success: true,
      results: [],
      meta: { changes: 2, last_row_id: 2, changed_db: true },
    });
    const read = await db.prepare("SELECT name FROM parents").all();
    expect(read.meta).toMatchObject({ changes: 0, changed_db: false });
    const returned = await db
      .prepare("INSERT INTO parents (name) VALUES ('caio') RETURNING id, name")
      .all();
    expect(returned).toMatchObject({
      results: [{ id: 3, name: "caio" }],
      meta: { changes: 1, last_row_id: 3, changed_db: true },
    });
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

  test("plans an indexed lookup as a search and an unindexed filter as a scan", async () => {
    const plan = async (sql: string) =>
      (await db.prepare(`EXPLAIN QUERY PLAN ${sql}`).bind(1).all<{ detail: string }>()).results.map(
        ({ detail }) => detail,
      );
    expect(await plan("SELECT name FROM parents WHERE score = ?")).toEqual([
      "SEARCH parents USING INDEX parents_score (score=?)",
    ]);
    expect(
      await plan(
        "SELECT name FROM children JOIN parents ON parents.id = children.parent_id WHERE children.id = ?",
      ),
    ).toEqual([
      "SEARCH children USING INTEGER PRIMARY KEY (rowid=?)",
      "SEARCH parents USING INTEGER PRIMARY KEY (rowid=?)",
    ]);
    expect(await plan("SELECT id FROM children WHERE parent_id = ?")).toEqual(["SCAN children"]);
  });

  test("lists tables with PRAGMA table_list and runs JSON functions", async () => {
    const { results } = await db.prepare("PRAGMA table_list").all<{ name: string; type: string }>();
    expect(results).toContainEqual(expect.objectContaining({ name: "parents", type: "table" }));
    expect(
      await db
        .prepare("SELECT value FROM json_each(?) ORDER BY value DESC")
        .bind(JSON.stringify([1, 3, 2]))
        .raw(),
    ).toEqual([[3], [2], [1]]);
  });
});

test("the test process's D1 refuses a second statement in one prepare instead of skipping it", async () => {
  const { db, close } = inProcessD1();
  await expect(db.prepare("SELECT 1; SELECT 2").all()).rejects.toThrow(
    "D1_ERROR: The test database runs one SQL statement per prepare(). Split the statements and pass them to batch().",
  );
  expect(await db.prepare("SELECT 1 AS one; -- trailing comment").first("one")).toBe(1);
  close();
});
