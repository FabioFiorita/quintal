import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { readMigrations } from "./read.ts";

function schema(scripts: string[]) {
  using db = new DatabaseSync(":memory:");
  for (const script of scripts) {
    db.exec(script);
  }
  const objects = db
    .prepare("SELECT sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name")
    .all() as { sql: string }[];
  return objects.map(({ sql }) => removeUnquotedWhitespace(sql));
}

function removeUnquotedWhitespace(sql: string) {
  return sql.replace(/("(?:[^"]|"")*"|`[^`]*`|'(?:[^']|'')*')|\s+/g, "$1");
}

const migrations = new URL("migrations/", pathToFileURL(`${process.cwd()}/`));
const tables = execFileSync("drizzle-kit", ["export"], { encoding: "utf8" });
if (JSON.stringify(schema([tables])) !== JSON.stringify(schema(await readMigrations(migrations)))) {
  console.error(
    "Drizzle tables and SQL migrations disagree. Run pnpm db:generate and review the SQL.",
  );
  process.exitCode = 1;
}
