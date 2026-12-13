import type { ApiErrorCode, CreateMedicine, ScheduleInput } from "@capshug/contracts";
import type { CatalogEntry } from "@capshug/server/domain";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError } from "../../../errors.ts";
import type { CapshugClientSources } from "./local.ts";

export async function rejectsWith(promise: Promise<unknown>, status: number, error: ApiErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(CapshugApiError);
  await expect(promise).rejects.toMatchObject({ status, body: { error } });
}

export const start = "2026-12-04T10:00:00.000Z";
export const saoPaulo = "America/Sao_Paulo";

export function sequentialIds() {
  let sequence = 0;
  return () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`;
}

export interface SuiteClock {
  now: string;
}

export function asNeeded(id: string): ScheduleInput {
  return { id, kind: "as_needed", startsOn: "2026-12-04" };
}

export function daily(id: string, times: string[], startsOn = "2026-12-04"): ScheduleInput {
  return {
    id,
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

export function testCapshugMedicines(
  name: string,
  freshClient: (sources: CapshugClientSources) => CapshugClient | Promise<CapshugClient>,
) {
  describe(name, () => {
    const clock: SuiteClock = { now: start };
    let client: CapshugClient;

    beforeEach(async () => {
      clock.now = start;
      client = await freshClient({
        now: () => clock.now,
        newId: sequentialIds(),
        timeZone: () => saoPaulo,
      });
    });

    function medicine(overrides: Partial<CreateMedicine> = {}): CreateMedicine {
      return {
        id: client.newId(),
        name: "Dipirona",
        form: "pill",
        schedules: [asNeeded(client.newId())],
        ...overrides,
      };
    }

    test("answers with the phone's time zone it sends with each change", () => {
      expect(client.timeZone()).toBe(saoPaulo);
    });

    test("starts empty, then keeps the medicine as sent, with the form's unit and the defaults", async () => {
      expect(await client.listMedicines()).toEqual([]);
      const input = medicine({ name: "  Dipirona \t 500 mg ", form: "liquid" });
      const made = await client.createMedicine(input);
      expect(made).toEqual({
        id: input.id,
        personId: expect.any(String),
        name: "Dipirona 500 mg",
        activeIngredient: null,
        strength: null,
        form: "liquid",
        unit: "ml",
        color: "blue",
        notes: "",
        status: "active",
        pause: null,
        alert: "notification",
        lowStockDays: 7,
        stock: null,
        boxSize: null,
        lastPrice: null,
        courseEndsAt: null,
        courseEndsAtStock: null,
        finished: false,
        nextDoseAt: null,
        catalogCode: null,
        createdVia: "manual",
        version: 1,
        schedules: [{ ...input.schedules[0], label: null, effectiveFrom: start }],
        createdAt: start,
        updatedAt: start,
      });
      expect(await client.listMedicines()).toEqual([made]);
    });

    test("a schedule's times come back in order, with no weekdays or cycle", async () => {
      const series = client.newId();
      const made = await client.createMedicine(
        medicine({ schedules: [daily(series, ["20:00", "08:00"])] }),
      );
      expect(made.schedules).toEqual([
        {
          ...daily(series, ["08:00", "20:00"]),
          weekdays: null,
          cycle: null,
          label: null,
          effectiveFrom: start,
        },
      ]);
    });

    test("sending the same create twice returns the medicine made first", async () => {
      const input = medicine();
      const first = await client.createMedicine(input);
      expect(await client.createMedicine({ ...input, name: "Something else" })).toEqual(first);
      expect(await client.listMedicines()).toHaveLength(1);
    });

    test("refuses a schedule no one can follow with its own code", async () => {
      const weekdaysDaily = { ...daily(client.newId(), ["08:00"]), weekdays: [1, 3] };
      await rejectsWith(
        client.createMedicine(medicine({ schedules: [weekdaysDaily] })),
        400,
        "schedule_weekdays_need_weeks",
      );
      const repeated = client.newId();
      await rejectsWith(
        client.createMedicine(medicine({ schedules: [asNeeded(repeated), asNeeded(repeated)] })),
        400,
        "schedule_ids_repeat",
      );
      await rejectsWith(
        client.createMedicine(medicine({ schedules: [daily(client.newId(), ["08:00", "08:00"])] })),
        400,
        "schedule_times_repeat",
      );
      await rejectsWith(client.createMedicine(medicine({ name: "  " })), 400, "invalid_input");
      expect(await client.listMedicines()).toEqual([]);
    });

    test("a treatment end needs counted stock, and no schedule may start after it", async () => {
      await rejectsWith(
        client.createMedicine(medicine({ courseEndsAtStock: 0 })),
        400,
        "course_end_needs_stock",
      );
      await rejectsWith(
        client.createMedicine(
          medicine({
            courseEndsAt: "2026-12-05T02:00:00.000Z",
            schedules: [
              asNeeded(client.newId()),
              { ...asNeeded(client.newId()), startsOn: "2026-12-05" },
            ],
          }),
        ),
        400,
        "schedule_starts_after_course_end",
      );
    });

    test("an edit on the version it saw changes the medicine; a stale one answers medicine_changed", async () => {
      const made = await client.createMedicine(medicine());
      clock.now = "2026-12-04T10:05:00.000Z";
      const edited = await client.updateMedicine(made.id, {
        version: made.version,
        name: "Dipirona sódica",
        form: "drops",
        strength: "500 mg/mL",
      });
      expect(edited).toMatchObject({
        name: "Dipirona sódica",
        form: "drops",
        unit: "drop",
        strength: "500 mg/mL",
        version: 2,
        updatedAt: clock.now,
        createdAt: start,
      });
      await rejectsWith(
        client.updateMedicine(made.id, { version: made.version, name: "Lost" }),
        409,
        "medicine_changed",
      );
      expect(await client.listMedicines()).toEqual([edited]);
    });

    test("ADD-8: an injection counts injections by default or insulin units when chosen, and keeps its unit through edits", async () => {
      const counted = await client.createMedicine(medicine({ name: "Ozempic", form: "injection" }));
      expect(counted).toMatchObject({ form: "injection", unit: "count" });
      const insulin = await client.createMedicine(
        medicine({ name: "Lantus", form: "injection", unit: "iu" }),
      );
      expect(insulin).toMatchObject({ form: "injection", unit: "iu" });

      const renamed = await client.updateMedicine(insulin.id, {
        version: 1,
        name: "Lantus Solostar",
      });
      expect(renamed).toMatchObject({ name: "Lantus Solostar", unit: "iu" });
      const sameForm = await client.updateMedicine(insulin.id, { version: 2, form: "injection" });
      expect(sameForm).toMatchObject({ unit: "iu" });
      const toCount = await client.updateMedicine(insulin.id, { version: 3, unit: "count" });
      expect(toCount).toMatchObject({ form: "injection", unit: "count" });
      const toUnits = await client.updateMedicine(insulin.id, { version: 4, unit: "iu" });
      expect(toUnits).toMatchObject({ unit: "iu" });
      const toLiquid = await client.updateMedicine(insulin.id, { version: 5, form: "liquid" });
      expect(toLiquid).toMatchObject({ form: "liquid", unit: "ml" });
    });

    test("ADD-8: a unit the form doesn't allow is invalid input, and nothing changes", async () => {
      await rejectsWith(
        client.createMedicine(medicine({ form: "pill", unit: "iu" })),
        400,
        "invalid_input",
      );
      const injection = await client.createMedicine(medicine({ form: "injection" }));
      await rejectsWith(
        client.updateMedicine(injection.id, { version: 1, form: "pill", unit: "iu" }),
        400,
        "invalid_input",
      );
      await rejectsWith(
        client.updateMedicine(injection.id, { version: 1, unit: "ml" }),
        400,
        "invalid_input",
      );
      expect(await client.listMedicines()).toEqual([injection]);
    });

    test("a changed time starts a new revision of the schedule; a new label keeps it", async () => {
      const series = client.newId();
      const made = await client.createMedicine(medicine({ schedules: [daily(series, ["08:00"])] }));
      clock.now = "2026-12-04T10:05:00.000Z";
      const relabeled = await client.updateMedicine(made.id, {
        version: made.version,
        schedules: [{ ...daily(series, ["08:00"]), label: "with breakfast" }],
      });
      expect(relabeled.schedules).toMatchObject([
        { id: series, label: "with breakfast", effectiveFrom: start },
      ]);
      clock.now = "2026-12-04T10:10:00.000Z";
      const moved = await client.updateMedicine(made.id, {
        version: relabeled.version,
        schedules: [daily(series, ["09:00"])],
      });
      expect(moved.schedules).toMatchObject([
        {
          id: series,
          times: [{ time: "09:00", amount: 1 }],
          label: null,
          effectiveFrom: clock.now,
        },
      ]);
    });

    test("a timed pause holds the medicine until it ends, and Resume ends any pause", async () => {
      const made = await client.createMedicine(medicine());
      await rejectsWith(client.pauseMedicine(made.id, { until: start }), 400, "pause_end_passed");
      const until = "2026-12-05T11:00:00.000Z";
      const paused = await client.pauseMedicine(made.id, { until });
      expect(paused).toMatchObject({
        status: "paused",
        pause: { startsAt: start, endsAt: until },
        version: 1,
      });
      clock.now = "2026-12-05T11:00:00.000Z";
      expect((await client.listMedicines())[0]).toMatchObject({ status: "active", pause: null });

      const again = await client.pauseMedicine(made.id, { until: null });
      expect(again).toMatchObject({ status: "paused", pause: { endsAt: null } });
      expect(await client.resumeMedicine(made.id)).toMatchObject({ status: "active", pause: null });
    });

    test("archive keeps the medicine and its schedules out of the way; restore brings it back", async () => {
      const made = await client.createMedicine(medicine());
      const archived = await client.archiveMedicine(made.id);
      expect(archived).toMatchObject({
        status: "archived",
        pause: null,
        schedules: made.schedules,
      });
      expect(await client.archiveMedicine(made.id)).toEqual(archived);
      await rejectsWith(client.pauseMedicine(made.id, { until: null }), 409, "medicine_archived");
      await rejectsWith(client.resumeMedicine(made.id), 409, "medicine_archived");
      clock.now = "2026-12-04T12:00:00.000Z";
      expect(await client.restoreMedicine(made.id)).toMatchObject({
        status: "active",
        pause: null,
        schedules: made.schedules,
      });
    });

    test("MED-5 without a next dose: as-needed, paused and finished by name, archived last", async () => {
      const make = (name: string) => client.createMedicine(medicine({ name }));
      const archived = await make("Aspirina");
      const paused = await make("Buscopan");
      await make("dorflex");
      await make("Cimegripe");
      const finished = await make("Allegra");
      await client.archiveMedicine(archived.id);
      await client.pauseMedicine(paused.id, { until: null });
      await client.setCourseEnd(finished.id, { courseEndsAt: start, courseEndsAtStock: null });
      expect((await client.listMedicines()).map(({ name }) => name)).toEqual([
        "Cimegripe",
        "dorflex",
        "Buscopan",
        "Allegra",
        "Aspirina",
      ]);
    });

    test("stock: none means not counting; a refill starts the count once per id; a correction sets it", async () => {
      const made = await client.createMedicine(medicine());
      expect(made.stock).toBeNull();
      const refill = {
        id: client.newId(),
        kind: "refill" as const,
        quantity: 30,
        priceCents: 2490,
        currency: "BRL",
      };
      expect(await client.recordStock(made.id, refill)).toMatchObject({ stock: 30 });
      expect(await client.recordStock(made.id, refill)).toMatchObject({ stock: 30 });
      expect(
        await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 12 }),
      ).toMatchObject({ stock: 12 });
      await rejectsWith(
        client.recordStock(made.id, {
          id: client.newId(),
          kind: "refill",
          quantity: 5,
          priceCents: 100,
        }),
        400,
        "invalid_input",
      );
      const other = await client.createMedicine(medicine({ name: "Other" }));
      await rejectsWith(client.recordStock(other.id, refill), 409, "id_taken");
    });

    test("MED-1 and STK-4: the box size stays through refills and corrections, and the last price paid comes back", async () => {
      const made = await client.createMedicine(medicine({ stock: 10 }));
      expect(made).toMatchObject({ stock: 10, boxSize: 10, lastPrice: null });
      const corrected = await client.recordStock(made.id, {
        id: client.newId(),
        kind: "adjust",
        count: 5,
      });
      expect(corrected).toMatchObject({ stock: 5, boxSize: 10 });
      const paid = await client.recordStock(made.id, {
        id: client.newId(),
        kind: "refill",
        quantity: 30,
        priceCents: 2490,
        currency: "BRL",
      });
      expect(paid).toMatchObject({
        stock: 35,
        boxSize: 10,
        lastPrice: { priceCents: 2490, currency: "BRL" },
      });
      const unpriced = await client.recordStock(made.id, {
        id: client.newId(),
        kind: "refill",
        quantity: 20,
      });
      expect(unpriced).toMatchObject({
        stock: 55,
        boxSize: 10,
        lastPrice: { priceCents: 2490, currency: "BRL" },
      });
      const uncounted = await client.createMedicine(medicine({ name: "Uncounted" }));
      expect(uncounted).toMatchObject({ stock: null, boxSize: null, lastPrice: null });
      const opened = await client.createMedicine(
        medicine({ name: "Opened", stock: 14, boxSize: 30 }),
      );
      expect(opened).toMatchObject({ stock: 14, boxSize: 30 });
      const resized = await client.updateMedicine(opened.id, {
        version: opened.version,
        boxSize: 20,
      });
      expect(resized).toMatchObject({ stock: 14, boxSize: 20 });
      const started = await client.recordStock(uncounted.id, {
        id: client.newId(),
        kind: "refill",
        quantity: 30,
      });
      expect(started).toMatchObject({ stock: 30, boxSize: 30 });
    });

    test("a treatment end on a date or at a stock amount finishes the medicine", async () => {
      const counted = await client.createMedicine(medicine({ stock: 10 }));
      expect(counted.stock).toBe(10);
      const atStock = await client.setCourseEnd(counted.id, {
        courseEndsAt: null,
        courseEndsAtStock: 10,
      });
      expect(atStock).toMatchObject({ courseEndsAtStock: 10, finished: true });
      const uncounted = await client.createMedicine(medicine({ name: "Uncounted" }));
      await rejectsWith(
        client.setCourseEnd(uncounted.id, { courseEndsAt: null, courseEndsAtStock: 0 }),
        400,
        "course_end_needs_stock",
      );
      const ending = "2026-12-04T15:00:00.000Z";
      expect(
        await client.setCourseEnd(uncounted.id, { courseEndsAt: ending, courseEndsAtStock: null }),
      ).toMatchObject({ courseEndsAt: ending, finished: false });
      clock.now = ending;
      expect((await client.listMedicines()).find(({ id }) => id === uncounted.id)).toMatchObject({
        finished: true,
      });
    });

    test("delete removes the medicine for good; a missing one is not found", async () => {
      const made = await client.createMedicine(medicine());
      await client.deleteMedicine(made.id);
      expect(await client.listMedicines()).toEqual([]);
      const missing = "00000000-0000-4000-8000-999999999999";
      await rejectsWith(client.deleteMedicine(made.id), 404, "medicine_not_found");
      await rejectsWith(
        client.updateMedicine(missing, { version: 1, name: "X" }),
        404,
        "medicine_not_found",
      );
      await rejectsWith(client.archiveMedicine(missing), 404, "medicine_not_found");
    });

    test("MPG-2: a medicine not linked to the catalog has no leaflet; a missing one is not found", async () => {
      const made = await client.createMedicine(medicine());
      expect(await client.medicineInfo(made.id)).toEqual({
        activeIngredient: null,
        catalogCode: null,
        leafletUrl: null,
      });
      await rejectsWith(client.medicineInfo(client.newId()), 404, "medicine_not_found");
      await client.signOut();
      await rejectsWith(client.medicineInfo(made.id), 401, "not_signed_in");
    });

    test("MPG-1: a medicine's latest 7 doses and refills come newest first, archived ones included", async () => {
      const made = await client.createMedicine(
        medicine({
          name: "Losartana",
          stock: 30,
          schedules: [
            daily(client.newId(), [
              "08:00",
              "09:00",
              "10:00",
              "11:00",
              "12:00",
              "13:00",
              "14:00",
              "15:00",
              "16:00",
            ]),
          ],
        }),
      );
      const other = await client.createMedicine(medicine());
      expect(await client.medicineActivity(made.id)).toEqual({ doses: [], refills: [] });

      clock.now = "2026-12-04T19:30:00.000Z";
      const due = (time: string) =>
        client
          .history("2026-12-04")
          .then(({ doses }) => doses.find(({ localDue }) => localDue === `2026-12-04T${time}`)!);
      const fifteen = await due("15:00");
      const fourteen = await due("14:00");
      await client.takeDoses({ doses: [{ id: fifteen.id, version: fifteen.version }] });
      await client.skipDoses({ doses: [{ id: fourteen.id, version: fourteen.version }] });
      await client.takeAsNeeded(other.id, { id: client.newId(), amount: 1 });
      await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 50 });
      const refill = async (medicineId: string, occurredAt: string) => {
        const id = client.newId();
        await client.recordStock(medicineId, { id, kind: "refill", quantity: 30, occurredAt });
        return id;
      };
      await refill(other.id, "2026-12-04T15:00:00.000Z");
      const bought = [];
      for (const occurredAt of [
        "2026-12-01T12:00:00.000Z",
        "2026-12-02T12:00:00.000Z",
        "2026-12-03T09:00:00.000Z",
        "2026-12-03T09:00:00.000Z",
        "2026-12-04T12:00:00.000Z",
        "2026-12-04T13:00:00.000Z",
        "2026-12-04T14:00:00.000Z",
      ]) {
        bought.push(await refill(made.id, occurredAt));
      }
      await refill(made.id, "2026-11-20T12:00:00.000Z");

      const read = await client.medicineActivity(made.id);
      expect(read.doses.map(({ localDue, status }) => [localDue.slice(11), status])).toEqual([
        ["15:00", "taken"],
        ["14:00", "skipped"],
        ["13:00", "missed"],
        ["12:00", "missed"],
        ["11:00", "missed"],
        ["10:00", "missed"],
        ["09:00", "missed"],
      ]);
      expect(read.doses[0]).toMatchObject({ id: fifteen.id, takenAt: clock.now, version: 2 });
      expect(read.refills.map(({ id }) => id)).toEqual(bought.toReversed());
      expect(read.refills[0]).toEqual({
        id: bought.at(-1),
        medicineId: made.id,
        quantity: 30,
        priceCents: null,
        currency: null,
        occurredAt: "2026-12-04T14:00:00.000Z",
      });

      clock.now = "2026-12-05T11:30:00.000Z";
      await client.archiveMedicine(made.id);
      const archived = await client.medicineActivity(made.id);
      expect(archived.doses.map(({ localDue }) => localDue.slice(5))).toEqual([
        "12-04T16:00",
        "12-04T15:00",
        "12-04T14:00",
        "12-04T13:00",
        "12-04T12:00",
        "12-04T11:00",
        "12-04T10:00",
      ]);
      expect(archived.refills).toEqual(read.refills);
      expect((await client.medicineActivity(other.id)).doses).toMatchObject([
        { source: "as_needed", status: "taken" },
      ]);
      await rejectsWith(client.medicineActivity(client.newId()), 404, "medicine_not_found");
      await client.signOut();
      await rejectsWith(client.medicineActivity(made.id), 401, "not_signed_in");
    });

    test("a new account's day is empty with no time zone, and the first medicine sets it", async () => {
      expect(await client.day("2026-12-04")).toEqual({
        date: "2026-12-04",
        timeZone: null,
        groups: [],
        missed: [],
        done: [],
        left: 0,
        remindersStopOn: null,
        remindersStopAt: null,
        remindersStopReason: null,
      });
      await client.createMedicine(medicine());
      expect(await client.day("2026-12-04")).toMatchObject({ timeZone: saoPaulo, left: 0 });
      await rejectsWith(client.day("4 Dec"), 400, "invalid_input");
    });

    test("SYS-1: the widget lists the doses through tomorrow earliest first, and one taken leaves it", async () => {
      expect(await client.widgetSnapshot()).toEqual({
        timeZone: null,
        doses: [],
        medicines: [],
        subscriptionRequired: false,
      });
      await client.createMedicine(
        medicine({ schedules: [daily(client.newId(), ["08:00", "20:00"])] }),
      );
      const { timeZone, doses } = await client.widgetSnapshot();
      expect(timeZone).toBe(saoPaulo);
      expect(doses.map(({ name, localDue }) => [name, localDue])).toEqual([
        ["Dipirona", "2026-12-04T08:00"],
        ["Dipirona", "2026-12-04T20:00"],
        ["Dipirona", "2026-12-05T08:00"],
        ["Dipirona", "2026-12-05T20:00"],
      ]);
      const [next] = doses;
      if (!next) throw new Error("The widget listed no dose.");
      await client.takeDoses({ doses: [{ id: next.id, version: next.version }] });
      expect((await client.widgetSnapshot()).doses.map(({ localDue }) => localDue)).toEqual([
        "2026-12-04T20:00",
        "2026-12-05T08:00",
        "2026-12-05T20:00",
      ]);
      await client.signOut();
      await rejectsWith(client.widgetSnapshot(), 401, "not_signed_in");
    });
  });
}

const dipirona = {
  name: "DIPIRONA SÓDICA",
  activeIngredient: "dipirona monoidratada",
  catalogCode: "105730313",
};

export const catalogForSuite: readonly CatalogEntry[] = [
  {
    name: "Tylenol (Oral Pill)",
    activeIngredient: "acetaminophen",
    catalogCode: "rxterms:1187315",
  },
  { ...dipirona, catalogCode: "183260015" },
  dipirona,
  { name: "NOVALGINA", activeIngredient: "dipirona monoidratada", catalogCode: "183260007" },
  { name: "OMEPRAZOL", activeIngredient: "omeprazol", catalogCode: "105730284" },
  { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
  {
    name: "CLORIDRATO DE METFORMINA",
    activeIngredient: "cloridrato de metformina",
    catalogCode: "105830421",
  },
  {
    name: "CLORIDRATO DE SERTRALINA",
    activeIngredient: "cloridrato de sertralina",
    catalogCode: "105730471",
  },
];

export function testCapshugCatalog(
  name: string,
  freshClient: (entries: readonly CatalogEntry[]) => Promise<CapshugClient>,
) {
  describe(name, () => {
    let client: CapshugClient;

    beforeEach(async () => {
      client = await freshClient(catalogForSuite);
    });

    test("ADD-12: searches only the requested country", async () => {
      expect((await client.catalogMedicines("tyle", undefined, "US")).medicines).toMatchObject([
        { catalogCode: "rxterms:1187315" },
      ]);
      expect((await client.catalogMedicines("tyle", undefined, "BR")).medicines).toEqual([]);
      for (const region of ["CA", "AU", "NZ"])
        expect((await client.catalogMedicines("dipi", undefined, region)).medicines).toEqual([]);
      await rejectsWith(client.catalogMedicines("tyle", undefined, "USA"), 400, "invalid_input");
    });

    test("ADD-12: suggests catalog names as they are typed, once per name, written as on a box", async () => {
      const dipironaSuggested = {
        name: "Dipirona Sódica",
        activeIngredient: "dipirona monoidratada",
        catalogCode: dipirona.catalogCode,
      };
      expect(await client.catalogMedicines("dipi")).toEqual({ medicines: [dipironaSuggested] });
      expect(await client.catalogMedicines("  DIPÍRONA   s")).toEqual({
        medicines: [dipironaSuggested],
      });
      expect(await client.catalogMedicines("Lo")).toEqual({
        medicines: [
          { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
        ],
      });
    });

    test("ADD-12: suggests names before signing in, as the first run asks before the account", async () => {
      await client.signOut();
      expect(await client.catalogMedicines("Lo")).toEqual({
        medicines: [
          { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
        ],
      });
    });

    test("ADD-12: suggests a generic listed by its salt from the start of the medicine's name", async () => {
      expect(await client.catalogMedicines("metf")).toEqual({
        medicines: [
          {
            name: "Cloridrato de Metformina",
            activeIngredient: "cloridrato de metformina",
            catalogCode: "105830421",
          },
        ],
      });
      expect((await client.catalogMedicines("SERTRAL")).medicines.map(({ name }) => name)).toEqual([
        "Cloridrato de Sertralina",
      ]);
      expect(await client.catalogMedicines('"metf*" OR (sertral) -')).toEqual({ medicines: [] });
    });

    test("ADD-12: suggests nothing for one letter or a name the catalog doesn't know", async () => {
      expect(await client.catalogMedicines("o")).toEqual({ medicines: [] });
      expect(await client.catalogMedicines("")).toEqual({ medicines: [] });
      expect(await client.catalogMedicines("Chá de camomila")).toEqual({ medicines: [] });
    });

    test("refuses a search longer than any medicine name", async () => {
      await rejectsWith(client.catalogMedicines("a".repeat(121)), 400, "invalid_input");
    });
  });
}
