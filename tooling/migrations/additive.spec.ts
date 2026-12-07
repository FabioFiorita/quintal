import { pathToFileURL } from "node:url";
import { expect, test } from "vitest";
import { additiveProblems, allowedChanges, products, schemaChanges } from "./additive.ts";
import { readMigrations } from "./read.ts";

const released = [
  "CREATE TABLE lists (id text PRIMARY KEY NOT NULL, name text NOT NULL, color text);",
  "CREATE INDEX lists_name ON lists (name);",
];

function changes(...next: string[]) {
  return schemaChanges(released, [...released, ...next]).map(({ name }) => name);
}

test("lets a release add tables, nullable columns, columns with a default and plain indexes", () => {
  expect(
    changes(
      "CREATE TABLE tags (id text PRIMARY KEY NOT NULL, name text NOT NULL UNIQUE);",
      "ALTER TABLE lists ADD COLUMN emoji text;",
      "ALTER TABLE lists ADD COLUMN position integer NOT NULL DEFAULT 0;",
      "CREATE INDEX lists_color ON lists (color);",
    ),
  ).toEqual([]);
});

test("lets Drizzle rebuild a table that keeps every column", () => {
  expect(
    changes(
      "CREATE TABLE __new_lists (id text PRIMARY KEY NOT NULL, name text NOT NULL, color text, kind text DEFAULT 'simple' NOT NULL);",
      "INSERT INTO __new_lists (id, name, color) SELECT id, name, color FROM lists;",
      "DROP TABLE lists;",
      "ALTER TABLE __new_lists RENAME TO lists;",
      "CREATE INDEX lists_name ON lists (name);",
    ),
  ).toEqual([]);
});

test("refuses what the previous code can't run on", () => {
  expect(changes("ALTER TABLE lists DROP COLUMN color;")).toEqual(["lists.color"]);
  expect(changes("ALTER TABLE lists RENAME COLUMN color TO colour;")).toEqual(["lists.color"]);
  expect(changes("DROP TABLE lists;")).toEqual(["lists"]);
  expect(
    changes(
      "CREATE TABLE __new_lists (id text PRIMARY KEY NOT NULL, name text NOT NULL, color text, owner text NOT NULL);",
      "DROP TABLE lists;",
      "ALTER TABLE __new_lists RENAME TO lists;",
    ),
  ).toEqual(["lists.owner"]);
  expect(changes("CREATE UNIQUE INDEX lists_unique_name ON lists (name);")).toEqual([
    "lists(name)",
  ]);
});

test("says what broke, why, and how to ship it, and lets only this version's listed removals through", () => {
  const found = schemaChanges(released, [...released, "ALTER TABLE lists DROP COLUMN color;"]);
  const [summary, problem, fix] = additiveProblems(
    "tastik",
    "tastik-v5.0.0",
    found,
    new Set(),
    "5.1.0",
  );
  expect(summary).toBe(
    "tastik 5.1.0 changes the database in a way the release tastik-v5.0.0 can't run on:",
  );
  expect(problem).toBe("  - removes or renames the column lists.color");
  expect(fix).toContain("the previous code keeps running on the new schema");
  expect(fix).toContain('{ "5.1.0": ["lists.color"] }');

  const removals = JSON.stringify({ "5.1.0": ["lists.color"] });
  expect(
    additiveProblems("tastik", "tastik-v5.0.0", found, allowedChanges(removals, "5.1.0"), "5.1.0"),
  ).toEqual([]);
  expect(
    additiveProblems("tastik", "tastik-v5.0.0", found, allowedChanges(removals, "5.2.0"), "5.2.0"),
  ).toHaveLength(3);
});

test.each(products)(
  "every %s migration so far only added to the schema before it",
  async (product) => {
    const migrations = await readMigrations(
      pathToFileURL(`${import.meta.dirname}/../../apps/${product}/server/migrations/`),
    );
    for (let count = 1; count < migrations.length; count += 1) {
      expect(schemaChanges(migrations.slice(0, count), migrations.slice(0, count + 1))).toEqual([]);
    }
  },
);
