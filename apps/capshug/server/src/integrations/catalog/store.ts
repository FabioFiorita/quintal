import { and, asc, eq, exists, gt, gte, inArray, lt, sql, type AnyColumn } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { alias } from "drizzle-orm/sqlite-core";
import { boundParametersPerQuery, chunks } from "../../features/doses/store.ts";
import type { AnvisaMedicine, CatalogChanges } from "./anvisa-file.pure.ts";
import { catalogWords } from "./catalog.pure.ts";
import { anvisaMedicineWords, anvisaMedicines, anvisaSync } from "./tables.ts";

export interface AnvisaSyncState {
  readonly etag: string | null;
  readonly lastModified: string | null;
  readonly syncedAt: string;
  readonly rowCount: number;
}

const medicineColumns = {
  registrationNumber: anvisaMedicines.registrationNumber,
  name: anvisaMedicines.name,
  normalizedName: anvisaMedicines.normalizedName,
  activeIngredient: anvisaMedicines.activeIngredient,
};

const syncStateColumns = {
  etag: anvisaSync.etag,
  lastModified: anvisaSync.lastModified,
  syncedAt: anvisaSync.syncedAt,
  rowCount: anvisaSync.rowCount,
};

const medicinesPerPage = 1000;
const singleSyncRow = 1;

function nextNameAfter(startOfName: string) {
  return `${startOfName.slice(0, -1)}${String.fromCharCode(startOfName.charCodeAt(startOfName.length - 1) + 1)}`;
}

function startingWith(column: AnyColumn, start: string) {
  return and(gte(column, start), lt(column, nextNameAfter(start)));
}

function namedFrom(start: string) {
  return startingWith(anvisaMedicines.normalizedName, start);
}

const otherWord = alias(anvisaMedicineWords, "other_word");

export function anvisaCatalogStore(binding: D1Database) {
  const db = drizzle(binding);

  return {
    async syncState(): Promise<AnvisaSyncState | null> {
      const [state] = await db
        .select(syncStateColumns)
        .from(anvisaSync)
        .where(eq(anvisaSync.id, singleSyncRow));
      return state ?? null;
    },
    async medicines(): Promise<Map<string, AnvisaMedicine>> {
      const stored = new Map<string, AnvisaMedicine>();
      for (let after = ""; ;) {
        const page = await db
          .select(medicineColumns)
          .from(anvisaMedicines)
          .where(gt(anvisaMedicines.registrationNumber, after))
          .orderBy(asc(anvisaMedicines.registrationNumber))
          .limit(medicinesPerPage);
        for (const medicine of page) stored.set(medicine.registrationNumber, medicine);
        const last = page.at(-1);
        if (page.length < medicinesPerPage || last === undefined) return stored;
        after = last.registrationNumber;
      }
    },
    async applySync({ upserts, removals }: CatalogChanges, state: AnvisaSyncState) {
      const columns = Object.keys(medicineColumns).length;
      const upserted = upserts.map(({ registrationNumber }) => registrationNumber);
      const words = upserts.flatMap(({ registrationNumber, normalizedName }) =>
        catalogWords(normalizedName).map((word) => ({ word, registrationNumber })),
      );
      await db.batch([
        db
          .insert(anvisaSync)
          .values({ id: singleSyncRow, ...state })
          .onConflictDoUpdate({ target: anvisaSync.id, set: state }),
        ...chunks([...removals], boundParametersPerQuery).map((registrations) =>
          db
            .delete(anvisaMedicines)
            .where(inArray(anvisaMedicines.registrationNumber, registrations)),
        ),
        ...chunks([...upserts], Math.floor(boundParametersPerQuery / columns)).map((rows) =>
          db
            .insert(anvisaMedicines)
            .values(rows)
            .onConflictDoUpdate({
              target: anvisaMedicines.registrationNumber,
              set: {
                name: sql.raw("excluded.name"),
                normalizedName: sql.raw("excluded.normalized_name"),
                activeIngredient: sql.raw("excluded.active_ingredient"),
              },
            }),
        ),
        ...chunks(upserted, boundParametersPerQuery).map((registrations) =>
          db
            .delete(anvisaMedicineWords)
            .where(inArray(anvisaMedicineWords.registrationNumber, registrations)),
        ),
        ...chunks(words, Math.floor(boundParametersPerQuery / 2)).map((rows) =>
          db.insert(anvisaMedicineWords).values(rows),
        ),
      ]);
    },
    async findByName(names: readonly string[]): Promise<AnvisaMedicine | null> {
      if (names.length === 0) return null;
      const [found] = await db
        .select(medicineColumns)
        .from(anvisaMedicines)
        .where(inArray(anvisaMedicines.normalizedName, [...names]))
        .orderBy(
          sql`length(${anvisaMedicines.normalizedName}) desc`,
          asc(anvisaMedicines.registrationNumber),
        )
        .limit(1);
      return found ?? null;
    },
    async firstByStartOfName(startOfName: string): Promise<AnvisaMedicine | null> {
      const [found] = await db
        .select(medicineColumns)
        .from(anvisaMedicines)
        .where(namedFrom(startOfName))
        .orderBy(asc(anvisaMedicines.normalizedName), asc(anvisaMedicines.registrationNumber))
        .limit(1);
      return found ?? null;
    },
    async firstOfEachNameFrom(start: string, limit: number): Promise<AnvisaMedicine[]> {
      return db
        .select({
          ...medicineColumns,
          registrationNumber: sql<string>`min(${anvisaMedicines.registrationNumber})`,
        })
        .from(anvisaMedicines)
        .where(namedFrom(start))
        .groupBy(anvisaMedicines.normalizedName)
        .orderBy(asc(anvisaMedicines.normalizedName))
        .limit(limit);
    },
    async firstOfEachNameWithWords(
      starts: readonly string[],
      limit: number,
    ): Promise<AnvisaMedicine[]> {
      const [leading, ...others] = [...starts].sort(
        (first, second) => second.length - first.length,
      );
      if (leading === undefined) return [];
      return db
        .select({
          ...medicineColumns,
          registrationNumber: sql<string>`min(${anvisaMedicines.registrationNumber})`,
        })
        .from(anvisaMedicineWords)
        .innerJoin(
          anvisaMedicines,
          eq(anvisaMedicines.registrationNumber, anvisaMedicineWords.registrationNumber),
        )
        .where(
          and(
            startingWith(anvisaMedicineWords.word, leading),
            ...others.map((start) =>
              exists(
                db
                  .select({ word: otherWord.word })
                  .from(otherWord)
                  .where(
                    and(
                      eq(otherWord.registrationNumber, anvisaMedicineWords.registrationNumber),
                      startingWith(otherWord.word, start),
                    ),
                  ),
              ),
            ),
          ),
        )
        .groupBy(anvisaMedicines.normalizedName)
        .orderBy(asc(anvisaMedicines.normalizedName))
        .limit(limit);
    },
    async startsAnotherIngredient(startOfName: string, activeIngredient: string) {
      const [other] = await db
        .select({ registrationNumber: anvisaMedicines.registrationNumber })
        .from(anvisaMedicines)
        .where(
          and(
            namedFrom(startOfName),
            sql`instr(${anvisaMedicines.activeIngredient}, ${activeIngredient}) = 0`,
          ),
        )
        .limit(1);
      return other !== undefined;
    },
    async find(registrationNumber: string): Promise<AnvisaMedicine | null> {
      const [found] = await db
        .select(medicineColumns)
        .from(anvisaMedicines)
        .where(eq(anvisaMedicines.registrationNumber, registrationNumber));
      return found ?? null;
    },
  };
}

export type AnvisaCatalogStore = ReturnType<typeof anvisaCatalogStore>;
