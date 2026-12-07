import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import { readMigrations } from "./read.ts";

/**
 * A release may only add to the database. D1 has no down migrations, and the code that was live
 * before keeps running on the new schema: in the seconds between the migration and the deploy, and
 * for as long as a rollback lasts. So, against the schema of the product's last release, a release
 * fails when it removes or renames a table or column, adds a NOT NULL column without a default, or
 * adds a unique index on columns that already held data. It compares the schema the migrations
 * build, not their SQL, because Drizzle rebuilds SQLite tables with DROP and RENAME as a matter of
 * course.
 */

export const products = ["tastik", "capshug"] as const;
export type Product = (typeof products)[number];

interface Table {
  readonly columns: ReadonlyMap<string, { readonly required: boolean }>;
  readonly uniqueIndexes: ReadonlySet<string>;
}

type Schema = ReadonlyMap<string, Table>;

function schemaOf(scripts: readonly string[]): Schema {
  using db = new DatabaseSync(":memory:");
  for (const script of scripts) db.exec(script);
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as { name: string }[];
  return new Map(
    tables.map(({ name }) => {
      const columns = db.prepare("SELECT * FROM pragma_table_info(?)").all(name) as {
        name: string;
        notnull: number;
        dflt_value: string | null;
        pk: number;
      }[];
      const indexes = db
        .prepare("SELECT name FROM pragma_index_list(?) WHERE \"unique\" = 1 AND origin != 'pk'")
        .all(name) as { name: string }[];
      return [
        name,
        {
          columns: new Map(
            columns.map((column) => [
              column.name,
              { required: column.notnull === 1 && column.dflt_value === null && column.pk === 0 },
            ]),
          ),
          uniqueIndexes: new Set(
            indexes.map((index) =>
              (
                db
                  .prepare("SELECT name FROM pragma_index_info(?) ORDER BY seqno")
                  .all(index.name) as {
                  name: string;
                }[]
              )
                .map((column) => column.name)
                .join(","),
            ),
          ),
        },
      ];
    }),
  );
}

export interface Change {
  /** What an allowed removal names: `table` or `table.column`. */
  readonly name: string;
  readonly problem: string;
}

export function schemaChanges(
  released: readonly string[],
  next: readonly string[],
): readonly Change[] {
  const before = schemaOf(released);
  const after = schemaOf(next);
  const changes: Change[] = [];
  for (const [tableName, table] of before) {
    const now = after.get(tableName);
    if (!now) {
      changes.push({ name: tableName, problem: `removes or renames the table ${tableName}` });
      continue;
    }
    for (const column of table.columns.keys()) {
      if (!now.columns.has(column)) {
        changes.push({
          name: `${tableName}.${column}`,
          problem: `removes or renames the column ${tableName}.${column}`,
        });
      }
    }
    for (const [column, { required }] of now.columns) {
      if (required && !table.columns.has(column)) {
        changes.push({
          name: `${tableName}.${column}`,
          problem: `adds ${tableName}.${column} as NOT NULL without a default, so the previous code's inserts fail`,
        });
      }
    }
    for (const columns of now.uniqueIndexes) {
      const existing = columns.split(",").every((column) => table.columns.has(column));
      if (existing && !table.uniqueIndexes.has(columns)) {
        changes.push({
          name: `${tableName}(${columns})`,
          problem: `adds a unique index on ${tableName}(${columns}), which rows written before it, or by the previous code, can break`,
        });
      }
    }
  }
  return changes;
}

const decision =
  "A release only adds to the database: D1 has no down migrations, and the previous code keeps running on the new schema between the migration and the deploy, and after any rollback. Keep the table or column (Drizzle can stop using it), give a new NOT NULL column a default, and remove what no deployed code reads in a later release.";

/**
 * The product's allowed removals, keyed by the version that ships them, so an entry can't let a
 * later release through: `{ "5.2.0": ["lists.color"] }` in `apps/<product>/server/migrations/removals.json`.
 */
export function allowedChanges(removalsFile: string | undefined, version: string): Set<string> {
  if (removalsFile === undefined) return new Set();
  const removals = JSON.parse(removalsFile) as Record<string, readonly string[]>;
  return new Set(removals[version] ?? []);
}

export function additiveProblems(
  product: Product,
  since: string,
  changes: readonly Change[],
  allowed: ReadonlySet<string>,
  version: string,
): string[] {
  const blocking = changes.filter((change) => !allowed.has(change.name));
  if (!blocking.length) return [];
  return [
    `${product} ${version} changes the database in a way the release ${since} can't run on:`,
    ...blocking.map((change) => `  - ${change.problem}`),
    `${decision} If the owner agreed that no deployed code reads it any more, list it under "${version}" in apps/${product}/server/migrations/removals.json, for example { "${version}": ["${blocking[0]?.name}"] }, and name it in the release pull request.`,
  ];
}

function git(args: readonly string[]) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

/** The newest `<product>-v*` tag reachable from HEAD that isn't on HEAD itself. */
export function lastRelease(product: Product): string | undefined {
  const onHead = new Set(git(["tag", "--points-at", "HEAD"]).split("\n"));
  return git(["tag", "--list", `${product}-v*`, "--merged", "HEAD", "--sort=-v:refname"])
    .split("\n")
    .filter(Boolean)
    .find((tag) => !onHead.has(tag));
}

function migrationsAt(ref: string, directory: string): string[] {
  return git(["ls-tree", "--name-only", `${ref}:${directory}`])
    .split("\n")
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => git(["show", `${ref}:${directory}/${file}`]));
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { app: { type: "string" }, since: { type: "string" } } });
  const product = values.app as Product;
  if (!products.includes(product)) {
    console.error(
      "Usage: node tooling/migrations/additive.ts --app <tastik|capshug> [--since <git ref>]",
    );
    process.exit(1);
  }
  const directory = `apps/${product}/server/migrations`;
  const since = values.since ?? lastRelease(product);
  if (since === undefined) {
    console.log(`No earlier ${product} release is tagged, so there is no schema to compare with.`);
    process.exit(0);
  }
  const version = (
    JSON.parse(readFileSync(`apps/${product}/contracts/src/app-version.json`, "utf8")) as {
      version: string;
    }
  ).version;
  const removals = `${directory}/removals.json`;
  const problems = additiveProblems(
    product,
    since,
    schemaChanges(
      migrationsAt(since, directory),
      await readMigrations(pathToFileURL(`${process.cwd()}/${directory}/`)),
    ),
    allowedChanges(existsSync(removals) ? readFileSync(removals, "utf8") : undefined, version),
    version,
  );
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`${product} ${version} only adds to the database of ${since}.`);
  }
}
