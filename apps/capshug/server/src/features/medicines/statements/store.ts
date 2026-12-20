import { and, eq, getTableColumns, sql, type SQL } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { medicines, people } from "../tables.ts";

export function insertWhen<Table extends SQLiteTable>(
  db: DrizzleD1Database,
  table: Table,
  row: Table["$inferInsert"],
  condition: SQL,
) {
  const fields: Record<string, unknown> = row;
  const values = Object.entries(getTableColumns(table)).map(([key, column]) =>
    sql.param(fields[key] ?? null, column),
  );
  return db.insert(table).select(sql`select ${sql.join(values, sql`, `)} where ${condition}`);
}

export function ownedBy(db: DrizzleD1Database, accountId: string, filter?: SQL) {
  return db
    .select({ id: medicines.id })
    .from(medicines)
    .innerJoin(people, eq(people.id, medicines.personId))
    .where(and(eq(people.accountId, accountId), filter));
}
