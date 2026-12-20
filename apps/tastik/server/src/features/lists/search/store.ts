import { accentedLetters, searchText } from "@tastik/contracts";
import { and, asc, desc, eq, gt, or, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { accessibleBy } from "../access/store.ts";
import { toRecord } from "../items/store.ts";
import type { SearchMatches } from "../model.pure.ts";
import { items, lists, tags } from "../tables.ts";

const foldedLetters = Object.entries(accentedLetters).flatMap(([plain, accented]) =>
  Array.from(accented + accented.toUpperCase(), (letter) => `, '${letter}', '${plain}')`),
);
const foldStart = sql.raw("replace(".repeat(foldedLetters.length));
const foldEnd = sql.raw(foldedLetters.join(""));

function searchTextOf(column: SQLiteColumn) {
  return sql`${foldStart}lower(${column})${foldEnd}`;
}

export async function searchLists(
  db: DrizzleD1Database,
  accountId: string,
  text: string,
  limit: number,
): Promise<SearchMatches> {
  const needle = searchText(text);
  const contains = (column: SQLiteColumn) => gt(sql`instr(${searchTextOf(column)}, ${needle})`, 0);
  const reference = {
    id: lists.id,
    name: lists.name,
    kind: lists.kind,
    icon: lists.icon,
    color: lists.color,
  };
  const [listRows, tagRows, itemRows] = await Promise.all([
    db
      .select(reference)
      .from(lists)
      .where(and(accessibleBy(db, accountId), contains(lists.name)))
      .orderBy(asc(searchTextOf(lists.name)), asc(lists.name))
      .limit(limit),
    db
      .select({ list: reference, tag: { id: tags.id, name: tags.name } })
      .from(tags)
      .innerJoin(lists, eq(lists.id, tags.listId))
      .where(and(accessibleBy(db, accountId), contains(tags.name)))
      .orderBy(asc(tags.nameKey))
      .limit(limit),
    db
      .select({ list: reference, row: items })
      .from(items)
      .innerJoin(lists, eq(lists.id, items.listId))
      .where(and(accessibleBy(db, accountId), or(contains(items.name), contains(items.notes))))
      .orderBy(desc(items.updatedAt), asc(items.sequence))
      .limit(limit),
  ]);
  return {
    lists: listRows,
    tags: tagRows,
    items: itemRows.map(({ list, row }) => ({ list, record: toRecord(row) })),
  };
}
