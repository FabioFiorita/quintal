import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { testDatabase } from "@quintal/api/testing";
import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { createLocalRevenueCat } from "@quintal/subscriptions/server";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { recordStatements } from "../../../testing.ts";
import { catalogSyncCron, rxTermsCron, runCron } from "../../jobs.ts";
import { createLocalPush } from "../push/local.ts";
import { medicineCatalog } from "./medicine-catalog.ts";
import { AnvisaFileError } from "./anvisa-file.pure.ts";
import { anvisaFileUrl, syncAnvisaCatalog } from "./anvisa-sync.ts";
import { anvisaCatalogStore, rxTermsStore } from "./store.ts";
import {
  anvisaFileText,
  anvisaRows,
  anvisaSample,
  anvisaSampleMedicines,
  streamOf,
  windows1252,
} from "./testing.ts";

const database = await testDatabase<D1Database>(
  new URL("../../../testing.ts", import.meta.url).href,
);
const db = database.db;
afterAll(() => database.dispose());
beforeEach(() => database.clear());

const firstRun = "2026-12-05T06:00:00.000Z";
const nextRun = "2026-12-06T06:00:00.000Z";
const published = "Fri, 04 Dec 2026 19:01:48 GMT";

const kedaxyl =
  '"MEDICAMENTO";"KEDAXYL";"03/10/2022";"Similar";115600249;"102032";"25351359909202074";"ANTIALOPECIA";"17562075000169 - CIFARMA CIENTÍFICA FARMACÊUTICA LTDA";"Ativo";"minoxidil"';

function anvisa(rows: readonly string[], version = '"first"', header?: string) {
  const site = {
    bytes: windows1252(anvisaFileText(rows, header)),
    version,
    status: 200,
    cutAfter: null as number | null,
    asked: [] as Headers[],
    request: async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(input instanceof Request ? input.url : input.toString()).toBe(anvisaFileUrl);
      const headers = new Headers(init?.headers);
      site.asked.push(headers);
      if (headers.get("if-none-match") === site.version) {
        return new Response(null, { status: 304, headers: { etag: site.version } });
      }
      const body = site.cutAfter === null ? site.bytes : site.bytes.slice(0, site.cutAfter);
      return new Response(site.status === 200 ? streamOf(body, 4096) : null, {
        status: site.status,
        headers: {
          etag: site.version,
          "last-modified": published,
          "content-length": String(site.bytes.length),
        },
      });
    },
  };
  return site;
}

async function storedMedicines() {
  const { results } = await db
    .prepare(
      "SELECT registration_number AS registrationNumber, name, normalized_name AS normalizedName, active_ingredient AS activeIngredient FROM anvisa_medicines ORDER BY registration_number",
    )
    .all();
  return results;
}

async function storedWords() {
  const { results } = await db
    .prepare(
      "SELECT registration_number AS registrationNumber, word FROM anvisa_medicine_words ORDER BY registration_number, word",
    )
    .all<{ registrationNumber: string; word: string }>();
  const words: Record<string, string[]> = {};
  for (const { registrationNumber, word } of results) {
    (words[registrationNumber] ??= []).push(word);
  }
  return words;
}

async function syncState() {
  return db
    .prepare(
      "SELECT etag, last_modified AS lastModified, synced_at AS syncedAt, row_count AS rowCount FROM anvisa_sync",
    )
    .all()
    .then(({ results }) => results);
}

function sync(site: ReturnType<typeof anvisa>, now: string, binding: D1Database = db) {
  return syncAnvisaCatalog(anvisaCatalogStore(binding), site.request, now);
}

const startOfNameSearch = expect.stringMatching(
  /^SEARCH anvisa_medicines USING INDEX anvisa_medicines_normalized_name /,
);

describe("syncing the catalog from Anvisa's open data", () => {
  test("the first sync stores each active registration and remembers the file's version", async () => {
    const site = anvisa(anvisaSample);

    expect(await sync(site, firstRun)).toEqual({
      kind: "synced",
      added: anvisaSampleMedicines.length,
      changed: 0,
      removed: 0,
      rowCount: anvisaSampleMedicines.length,
    });

    expect(await storedMedicines()).toEqual(anvisaSampleMedicines);
    expect(await syncState()).toEqual([
      { etag: '"first"', lastModified: published, syncedAt: firstRun, rowCount: 7 },
    ]);
    expect(site.asked[0]?.has("if-none-match")).toBe(false);
  });

  test("an unchanged file costs one read and writes nothing", async () => {
    const site = anvisa(anvisaSample);
    await sync(site, firstRun);
    const recording = recordStatements(db);

    expect(await sync(site, nextRun, recording.db)).toEqual({ kind: "unchanged" });

    expect(site.asked[1]?.get("if-none-match")).toBe('"first"');
    expect(site.asked[1]?.get("if-modified-since")).toBe(published);
    expect(recording.statements).toHaveLength(1);
    expect(recording.writes()).toEqual([]);
    expect(await syncState()).toEqual([
      { etag: '"first"', lastModified: published, syncedAt: firstRun, rowCount: 7 },
    ]);
  });

  test("a changed file writes only the medicines that changed, arrived or left", async () => {
    await sync(anvisa(anvisaSample), firstRun);
    const renamedTylenol = anvisaRows.tylenol.replace('"TYLENOL"', '"TYLENOL DC"');
    const cancelledEmpatiq = anvisaRows.empatiq.replace('"Ativo"', '"Inativo"');
    const changed = anvisaSample
      .map((row) => (row === anvisaRows.tylenol ? renamedTylenol : row))
      .map((row) => (row === anvisaRows.empatiq ? cancelledEmpatiq : row))
      .concat(kedaxyl);
    const recording = recordStatements(db);

    expect(await sync(anvisa(changed, '"second"'), nextRun, recording.db)).toEqual({
      kind: "synced",
      added: 1,
      changed: 1,
      removed: 1,
      rowCount: 7,
    });

    const writes = recording.writes();
    const paramsOf = (statement: RegExp) =>
      writes.filter(({ sql }) => statement.test(sql)).map(({ params }) => params);
    expect(paramsOf(/^delete from "anvisa_medicines"/i)).toEqual([["100330234"]]);
    expect(paramsOf(/^delete from "anvisa_medicine_words"/i)).toEqual([["157211214", "115600249"]]);
    expect(paramsOf(/^insert into "anvisa_medicine_words"/i)).toEqual([
      ["tylenol", "157211214", "dc", "157211214", "kedaxyl", "115600249"],
    ]);
    expect(
      writes
        .filter(({ sql }) => /^insert into "anvisa_medicines"/i.test(sql))
        .map(({ params }) => params),
    ).toEqual([
      [
        "157211214",
        "TYLENOL DC",
        "tylenol dc",
        "paracetamol",
        "115600249",
        "KEDAXYL",
        "kedaxyl",
        "minoxidil",
      ],
    ]);
    expect(writes).toHaveLength(5);
    expect(await storedMedicines()).toEqual(
      [
        ...anvisaSampleMedicines.filter(
          ({ registrationNumber }) => !["100330234", "157211214"].includes(registrationNumber),
        ),
        {
          registrationNumber: "115600249",
          name: "KEDAXYL",
          normalizedName: "kedaxyl",
          activeIngredient: "minoxidil",
        },
        {
          registrationNumber: "157211214",
          name: "TYLENOL DC",
          normalizedName: "tylenol dc",
          activeIngredient: "paracetamol",
        },
      ].sort((first, second) => first.registrationNumber.localeCompare(second.registrationNumber)),
    );
    expect(await syncState()).toEqual([
      { etag: '"second"', lastModified: published, syncedAt: nextRun, rowCount: 7 },
    ]);
    expect(await storedWords()).toEqual({
      "105830828": ["losartana", "potassica"],
      "115600249": ["kedaxyl"],
      "116370168": ["ondansetrona"],
      "121420672": ["7", "grip", "pyrena", "vick"],
      "157211214": ["dc", "tylenol"],
      "167730461": ["losartana", "potassica"],
      "167730537": ["hidroclorotiazida", "losartana", "potassica"],
    });
  });

  test("a corrected active ingredient replaces the stored one", async () => {
    await sync(anvisa(anvisaSample), firstRun);
    const corrected = anvisaSample.map((row) =>
      row === anvisaRows.tylenol ? row.replace("paracetamol", "dipirona") : row,
    );
    await sync(anvisa(corrected, '"second"'), nextRun);
    expect(await storedMedicines()).toContainEqual(
      expect.objectContaining({ name: "TYLENOL", activeIngredient: "dipirona" }),
    );
  });

  test("a download cut short, a changed layout or an error answer changes nothing", async () => {
    await sync(anvisa(anvisaSample), firstRun);
    const before = { medicines: await storedMedicines(), state: await syncState() };
    const cutShort = anvisa(anvisaSample.slice(0, 5), '"second"');
    cutShort.cutAfter = cutShort.bytes.lastIndexOf(10);
    const newLayout = anvisa(
      [kedaxyl],
      '"second"',
      anvisaFileText([]).trim().replace("PRINCIPIO_ATIVO", "PRINCIPIOS_ATIVOS"),
    );
    const unavailable = anvisa(anvisaSample, '"second"');
    unavailable.status = 503;
    const nothingActive = anvisa([anvisaRows.inactive], '"second"');

    for (const site of [cutShort, newLayout, unavailable, nothingActive]) {
      const recording = recordStatements(db);
      await expect(sync(site, nextRun, recording.db)).rejects.toThrow(AnvisaFileError);
      expect(recording.writes()).toEqual([]);
    }
    expect({ medicines: await storedMedicines(), state: await syncState() }).toEqual(before);
  });

  test("compares against every stored medicine, however many pages they take", async () => {
    const store = anvisaCatalogStore(db);
    const many = Array.from({ length: 2345 }, (_, index) => ({
      registrationNumber: String(100000000 + index),
      name: `REMÉDIO ${index}`,
      normalizedName: `remedio ${index}`,
      activeIngredient: "substância",
    }));
    await store.applySync(
      { upserts: many, removals: [] },
      { etag: null, lastModified: null, syncedAt: firstRun, rowCount: many.length },
    );

    expect([...(await store.medicines()).values()]).toEqual(many);
  });

  test("the sync and the catalog's lookups read through indexes, never a whole table", async () => {
    const recording = recordStatements(db);
    const store = anvisaCatalogStore(recording.db);
    await syncAnvisaCatalog(store, anvisa(anvisaSample).request, firstRun);
    await syncAnvisaCatalog(store, anvisa([kedaxyl], '"second"').request, nextRun);
    const catalog = medicineCatalog(store, rxTermsStore(db));
    await catalog.match("Losartana Potássica 50 mg");
    await catalog.match("Losartana 50 mg");
    await catalog.leaflet("105830828");

    const plans = await recording.plans();
    expect(plans.length).toBeGreaterThan(5);
    expect(
      plans.filter(({ plan }) =>
        plan.some((step) => /^SCAN (?!CONSTANT ROW|\d+-ROW VALUES CLAUSE)/.test(step)),
      ),
    ).toEqual([]);
  });

  test("name suggestions read index ranges in name order, and a single letter asks nothing", async () => {
    await syncAnvisaCatalog(anvisaCatalogStore(db), anvisa(anvisaSample).request, firstRun);
    const recording = recordStatements(db);
    const catalog = medicineCatalog(anvisaCatalogStore(recording.db), rxTermsStore(recording.db));

    expect(await catalog.suggest(" l ")).toEqual([]);
    expect(recording.statements).toEqual([]);

    expect(await catalog.suggest("losartana")).toEqual([
      {
        name: "Losartana Potássica",
        activeIngredient: "losartana potássica",
        catalogCode: "105830828",
      },
      {
        name: "Losartana Potássica + Hidroclorotiazida",
        activeIngredient: "losartana potássica, hidroclorotiazida",
        catalogCode: "167730537",
      },
    ]);
    expect(await catalog.suggest("grip pyr")).toEqual([
      {
        name: "Vick Pyrena Grip – 7",
        activeIngredient: "paracetamol, maleato de clorfeniramina, cloridrato de fenilefrina",
        catalogCode: "121420672",
      },
    ]);
    const plans = await recording.plans();
    const wordSearches = plans.filter(({ sql }) => sql.includes('from "anvisa_medicine_words"'));
    expect(plans.filter((search) => !wordSearches.includes(search))).toEqual([
      { sql: expect.any(String), plan: [startOfNameSearch] },
      { sql: expect.any(String), plan: [startOfNameSearch] },
    ]);
    expect(wordSearches).toHaveLength(2);
    for (const { plan } of wordSearches) {
      expect(plan).toEqual(
        expect.arrayContaining([
          expect.stringMatching(
            /^SEARCH anvisa_medicine_words USING COVERING INDEX sqlite_autoindex_anvisa_medicine_words_1 \(word>\? AND word<\?\)/,
          ),
          expect.stringMatching(
            /^SEARCH anvisa_medicines USING INDEX sqlite_autoindex_anvisa_medicines_1 \(registration_number=\?\)/,
          ),
        ]),
      );
      expect(plan.filter((step) => step.startsWith("SCAN "))).toEqual([]);
    }
  });
});

describe("the daily catalog cron", () => {
  test("is scheduled beside the minute cron in every environment", () => {
    const config = readFileSync(
      fileURLToPath(new URL("../../../wrangler.jsonc", import.meta.url).href),
      "utf8",
    );
    const crons = [...config.matchAll(/"crons":\s*(\[[^\]]*\])/g)].map(
      ([, list]) => JSON.parse(list ?? "[]") as unknown,
    );
    expect(crons).toEqual([
      ["* * * * *", catalogSyncCron, rxTermsCron],
      ["* * * * *", catalogSyncCron, rxTermsCron],
      ["* * * * *", catalogSyncCron, rxTermsCron],
    ]);
  });

  test("syncs the catalog only on the daily cron", async () => {
    const site = anvisa(anvisaSample);
    const push = createLocalPush();
    const { revenueCat } = createLocalRevenueCat();
    const recording = recordStatements(db);
    const dependencies = {
      db: recording.db,
      push: push.push,
      revenueCat,
      sendEmail: async () => {},
      request: site.request,
      reporting: createLocalServerErrorReporting(() => {}).reporting,
    };

    await runCron("* * * * *", dependencies, firstRun);
    expect(site.asked).toEqual([]);
    expect(recording.statements.some(({ sql }) => sql.includes("anvisa_"))).toBe(false);

    recording.statements.length = 0;
    await runCron(catalogSyncCron, dependencies, firstRun);
    expect(site.asked).toHaveLength(1);
    expect(recording.statements.every(({ sql }) => sql.includes("anvisa_"))).toBe(true);
    expect(await storedMedicines()).toEqual(anvisaSampleMedicines);
  });

  test("a failed daily catalog sync is reported as the catalog job and still fails", async () => {
    const site = anvisa(anvisaSample);
    site.status = 503;
    const errors = createLocalServerErrorReporting(() => {});
    const { revenueCat } = createLocalRevenueCat();
    const dependencies = {
      db,
      push: createLocalPush().push,
      revenueCat,
      sendEmail: async () => {},
      request: site.request,
      reporting: errors.reporting,
    };

    await expect(runCron(catalogSyncCron, dependencies, firstRun)).rejects.toMatchObject({
      name: "AnvisaFileError",
    });
    expect(errors.read()).toEqual([
      { type: "AnvisaFileError", causes: [], where: "job", task: "catalog" },
    ]);
  });
});
