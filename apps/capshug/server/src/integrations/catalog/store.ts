import type { RxTermsMedicine } from "./rxterms-file.pure.ts";
import { and, asc, eq, exists, gt, gte, inArray, lt, sql, type AnyColumn } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { alias } from "drizzle-orm/sqlite-core";
import { chunks } from "@quintal/api/server";
import { boundParametersPerQuery } from "../d1/store.ts";
import type { AnvisaMedicine, CatalogChanges } from "./anvisa-file.pure.ts";
import { catalogWords } from "./catalog.pure.ts";
import {
  anvisaMedicineWords,
  anvisaMedicines,
  anvisaSync,
  rxTermsMedicines,
  rxTermsWords,
  rxTermsSync,
} from "./tables.ts";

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

function searchStore(
  binding: D1Database,
  medicines: typeof anvisaMedicines | typeof rxTermsMedicines,
  words: typeof anvisaMedicineWords | typeof rxTermsWords,
) {
  const db = drizzle(binding);
  const otherWord = alias(words, "other_word");
  const code = "rxcui" in medicines ? medicines.rxcui : medicines.registrationNumber;
  const key = "rxcui" in medicines ? medicines.normalizedName : medicines.registrationNumber;
  const wordKey = "normalizedName" in words ? words.normalizedName : words.registrationNumber;
  const otherKey =
    "normalizedName" in otherWord ? otherWord.normalizedName : otherWord.registrationNumber;
  const medicineColumns = {
    code,
    name: medicines.name,
    normalizedName: medicines.normalizedName,
    activeIngredient: medicines.activeIngredient,
  };
  return {
    async findByName(names: readonly string[]) {
      if (names.length === 0) return null;
      const [found] = await db
        .select(medicineColumns)
        .from(medicines)
        .where(inArray(medicines.normalizedName, [...names]))
        .orderBy(sql`length(${medicines.normalizedName}) desc`, asc(code))
        .limit(1);
      return found ?? null;
    },
    async firstByStartOfName(startOfName: string) {
      const [found] = await db
        .select(medicineColumns)
        .from(medicines)
        .where(startingWith(medicines.normalizedName, startOfName))
        .orderBy(asc(medicines.normalizedName), asc(code))
        .limit(1);
      return found ?? null;
    },
    async firstOfEachNameFrom(start: string, limit: number) {
      return db
        .select({
          ...medicineColumns,
          code: sql<string>`min(${code})`,
        })
        .from(medicines)
        .where(startingWith(medicines.normalizedName, start))
        .groupBy(medicines.normalizedName)
        .orderBy(asc(medicines.normalizedName))
        .limit(limit);
    },
    async firstOfEachNameWithWords(starts: readonly string[], limit: number) {
      const [leading, ...others] = [...starts].sort(
        (first, second) => second.length - first.length,
      );
      if (leading === undefined) return [];
      return db
        .select({
          ...medicineColumns,
          code: sql<string>`min(${code})`,
        })
        .from(words)
        .innerJoin(medicines, eq(key, wordKey))
        .where(
          and(
            startingWith(words.word, leading),
            ...others.map((start) =>
              exists(
                db
                  .select({ word: otherWord.word })
                  .from(otherWord)
                  .where(and(eq(otherKey, wordKey), startingWith(otherWord.word, start))),
              ),
            ),
          ),
        )
        .groupBy(medicines.normalizedName)
        .orderBy(asc(medicines.normalizedName))
        .limit(limit);
    },
  };
}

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
    ...searchStore(binding, anvisaMedicines, anvisaMedicineWords),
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

export function rxTermsStore(binding: D1Database) {
  const db = drizzle(binding);
  return {
    ...searchStore(binding, rxTermsMedicines, rxTermsWords),
    async release() {
      const [state] = await db.select().from(rxTermsSync);
      return state?.release;
    },
    async replace(rows: RxTermsMedicine[], release: string, syncedAt: string) {
      await binding.batch([
        binding.prepare("DELETE FROM rxterms_medicines"),
        binding.prepare("DELETE FROM rxterms_sync"),
        ...chunks(rows, 500).flatMap((page) => [
          binding
            .prepare(`INSERT INTO rxterms_medicines (rxcui,name,normalized_name,active_ingredient)
            SELECT value->>'$.rxcui', value->>'$.name', value->>'$.normalizedName', value->>'$.activeIngredient' FROM json_each(?)`)
            .bind(JSON.stringify(page)),
          binding
            .prepare(`INSERT INTO rxterms_words (word,normalized_name)
            SELECT value->>0, value->>1 FROM json_each(?)`)
            .bind(
              JSON.stringify(
                page.flatMap((row) =>
                  catalogWords(row.normalizedName).map((word) => [word, row.normalizedName]),
                ),
              ),
            ),
        ]),
        binding
          .prepare("INSERT INTO rxterms_sync (release,synced_at) VALUES (?,?)")
          .bind(release, syncedAt),
      ]);
    },
  };
}
