import { testDatabase } from "@quintal/api/testing";
import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { runJobs } from "@quintal/server";
import { createLocalRevenueCat } from "@quintal/subscriptions/server";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { recordStatements, testOrigin } from "../../../testing.ts";
import { capshugJobs, catalogSyncCron } from "../../jobs.ts";
import { capshug } from "../../product.ts";
import { createLocalPush } from "@quintal/integrations/server/push/local";
import { AnvisaFileError } from "./anvisa-file.pure.ts";
import { anvisaFileUrl, syncAnvisaCatalog } from "./anvisa-sync.ts";
import { anvisaCatalogStore } from "./store.ts";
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
});

test("syncs the catalog only at its own time of day", async () => {
  const site = anvisa(anvisaSample);
  const recording = recordStatements(db);
  const services = {
    db: recording.db,
    origin: testOrigin,
    push: createLocalPush().push,
    revenueCat: createLocalRevenueCat().revenueCat,
    sendEmail: async () => {},
    request: site.request,
    reporting: createLocalServerErrorReporting(() => {}).reporting,
    now: () => firstRun,
  };
  const run = (cron: string) => runJobs(capshug, capshugJobs(services), { cron, ...services });

  await run("* * * * *");
  expect(site.asked).toEqual([]);
  expect(recording.statements.some(({ sql }) => sql.includes("anvisa_"))).toBe(false);

  recording.statements.length = 0;
  await run(catalogSyncCron);
  expect(site.asked).toHaveLength(1);
  expect(recording.statements.every(({ sql }) => sql.includes("anvisa_"))).toBe(true);
  expect(await storedMedicines()).toEqual(anvisaSampleMedicines);
});
