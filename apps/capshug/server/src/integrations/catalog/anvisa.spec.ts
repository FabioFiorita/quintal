import { testDatabase } from "@quintal/api/testing";
import { afterAll, beforeEach, expect, test } from "vitest";
import { anvisaCatalog } from "./anvisa.ts";
import { syncAnvisaCatalog } from "./anvisa-sync.ts";
import { catalogKey } from "./catalog.pure.ts";
import { anvisaCatalogStore } from "./store.ts";
import {
  anvisaFileText,
  anvisaSample,
  streamOf,
  testMedicineCatalog,
  windows1252,
} from "./testing.ts";

const database = await testDatabase<Env>(new URL("../../../testing.ts", import.meta.url).href);
const store = anvisaCatalogStore(database.env.DB);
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
  return anvisaCatalog(store);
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
  const catalog = anvisaCatalog(store);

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
  const catalog = anvisaCatalog(store);
  expect(await catalog.match("Losartana 50 mg")).toBeNull();
  expect(await catalog.leaflet("105830828")).toEqual({
    leafletUrl: leafletOf("105830828"),
    activeIngredient: null,
  });
});
