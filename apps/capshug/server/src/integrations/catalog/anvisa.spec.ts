import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { testDatabase } from "@quintal/api/testing";
import { afterAll, beforeEach, expect, test } from "vitest";
import { medicineCatalog } from "./medicine-catalog.ts";
import { syncAnvisaCatalog } from "./anvisa-sync.ts";
import { catalogKey, catalogWords } from "./catalog.pure.ts";
import { anvisaCatalogStore, rxTermsStore } from "./store.ts";
import {
  anvisaFileText,
  anvisaSample,
  streamOf,
  testMedicineCatalog,
  windows1252,
} from "./testing.ts";

const database = await testDatabase<D1Database>(
  new URL("../../../testing.ts", import.meta.url).href,
);
const db = database.db;
const store = anvisaCatalogStore(db);
afterAll(() => database.dispose());
beforeEach(() => database.clear());

testMedicineCatalog("Anvisa's catalog in D1", async (entries) => {
  await store.applySync(
    {
      upserts: entries.map((entry) => ({
        registrationNumber: entry.catalogCode,
        name: entry.name,
        normalizedName: catalogKey(entry.name),
        activeIngredient: entry.activeIngredient,
      })),
      removals: [],
    },
    {
      etag: null,
      lastModified: null,
      syncedAt: "2026-12-05T06:00:00.000Z",
      rowCount: entries.length,
    },
  );
  return medicineCatalog(store, rxTermsStore(db));
});

const leafletOf = (registration: string) =>
  `https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=${registration}`;

test("after the daily sync, matches drafts to real Anvisa registrations", async () => {
  const bytes = windows1252(anvisaFileText(anvisaSample));
  await syncAnvisaCatalog(
    store,
    async () => new Response(streamOf(bytes, 4096)),
    "2026-12-05T06:00:00.000Z",
  );
  const catalog = medicineCatalog(store, rxTermsStore(db));

  expect(await catalog.match("Losartana 50 mg")).toEqual({
    activeIngredient: "losartana potássica",
    catalogCode: "105830828",
  });
  expect(await catalog.match("Tylenol 750 mg")).toEqual({
    activeIngredient: "paracetamol",
    catalogCode: "157211214",
  });
  expect(await catalog.match("Ondansetrona 8 mg")).toEqual({
    activeIngredient: "cloridrato de ondansetrona di-hidratado",
    catalogCode: "116370168",
  });
  expect(await catalog.match("Amlodipina 5 mg")).toBeNull();
  expect(await catalog.match("Zior")).toBeNull();
  expect(await catalog.leaflet("167730537")).toEqual({
    leafletUrl: leafletOf("167730537"),
    activeIngredient: "losartana potássica, hidroclorotiazida",
  });
});

test("still links a well-formed registration before the first sync", async () => {
  const catalog = medicineCatalog(store, rxTermsStore(db));
  expect(await catalog.match("Losartana 50 mg")).toBeNull();
  expect(await catalog.leaflet("105830828")).toEqual({
    leafletUrl: leafletOf("105830828"),
    activeIngredient: null,
  });
});

test("medicines stored before word search are found by any word as soon as the migration runs", async () => {
  const migration = await readFile(
    fileURLToPath(
      new URL("../../../migrations/0011_anvisa_medicine_words.sql", import.meta.url).href,
    ),
    "utf8",
  );
  const backfill = migration
    .split("--> statement-breakpoint")
    .find((statement) => /^\s*WITH RECURSIVE/.test(statement));
  const stored = [
    "CLORIDRATO DE METFORMINA",
    "CLORIDRATO DE SERTRALINA",
    "MALEATO DE ENALAPRIL",
    "BESILATO DE ANLODIPINO",
    "AMOXICILINA+CLAVULANATO DE POTÁSSIO",
    "ACETATO DE ZINCO 0,5 MEQ/ML",
    "B.BRAUN SOLUÇÃO DE RINGER Nº3",
    "VICK PYRENA GRIP – 7",
    "ADEMPAS®",
    "DE DE DE",
  ].map((name, index) => ({
    registrationNumber: String(100000001 + index),
    name,
    normalizedName: catalogKey(name),
  }));
  await db.batch(
    stored.map(({ registrationNumber, name, normalizedName }) =>
      db
        .prepare(
          "INSERT INTO anvisa_medicines (registration_number, name, normalized_name, active_ingredient) VALUES (?, ?, ?, ?)",
        )
        .bind(registrationNumber, name, normalizedName, normalizedName),
    ),
  );
  const catalog = medicineCatalog(store, rxTermsStore(db));
  expect(await catalog.suggest("metf")).toEqual([]);

  await db.prepare(backfill ?? "").run();

  const { results } = await db
    .prepare(
      "SELECT registration_number AS registrationNumber, word FROM anvisa_medicine_words ORDER BY rowid",
    )
    .all<{ registrationNumber: string; word: string }>();
  for (const { registrationNumber, normalizedName } of stored) {
    expect(
      results
        .filter((row) => row.registrationNumber === registrationNumber)
        .map(({ word }) => word)
        .sort(),
      normalizedName,
    ).toEqual(catalogWords(normalizedName).sort());
  }
  for (const [typed, name] of [
    ["metf", "Cloridrato de Metformina"],
    ["sertral", "Cloridrato de Sertralina"],
    ["enalap", "Maleato de Enalapril"],
    ["anlodip", "Besilato de Anlodipino"],
    ["clavul", "Amoxicilina+clavulanato de Potássio"],
  ] as const) {
    expect((await catalog.suggest(typed)).map((medicine) => medicine.name)).toEqual([name]);
  }
});
