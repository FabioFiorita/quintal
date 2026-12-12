import type { CreateMedicine, Report } from "@capshug/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import {
  daily,
  rejectsWith,
  saoPaulo,
  sequentialIds,
  type SuiteClock,
} from "../../medicines/adapters/testing.ts";

const seeded = "2026-11-28T10:00:00.000Z";
const evening = "2026-12-04T22:00:00.000Z";

function counts({ onTime, late, missed, skipped }: Report["outcomes"]) {
  return [onTime, late, missed, skipped];
}

export async function fiftyTaken(
  client: CapshugClient,
  clock: SuiteClock,
  beforeEachDay: () => Promise<void> = async () => {},
) {
  clock.now = "2026-11-30T10:00:00.000Z";
  const times = Array.from(
    { length: 10 },
    (_, index) => `08:${String(index * 5).padStart(2, "0")}`,
  );
  const losartana = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    schedules: [daily(client.newId(), times, "2026-11-30")],
  });
  for (const date of ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]) {
    clock.now = `${date}T13:00:00.000Z`;
    await client.day(date);
    const { doses } = await client.history(date);
    await beforeEachDay();
    await client.takeDoses({
      doses: doses
        .filter(({ medicineId }) => medicineId === losartana.id)
        .map(({ id, version }) => ({ id, version })),
      takenAt: `${date}T08:05:00-03:00`,
    });
  }
  return losartana;
}

export const novemberSummaryAt = "2026-12-01T12:00:00.000Z";

export function testCapshugReports(
  name: string,
  freshClient: (sources: CapshugClientSources) => CapshugClient | Promise<CapshugClient>,
  summarizeNovember: (client: CapshugClient) => Promise<void>,
) {
  describe(name, () => {
    const clock: SuiteClock = { now: seeded };
    let client: CapshugClient;

    beforeEach(async () => {
      clock.now = seeded;
      client = await freshClient({
        now: () => clock.now,
        newId: sequentialIds(),
        timeZone: () => saoPaulo,
      });
    });

    function medicine(overrides: Partial<CreateMedicine>): CreateMedicine {
      return {
        id: client.newId(),
        name: "Losartana Potássica",
        form: "pill",
        stock: 30,
        schedules: [daily(client.newId(), ["08:00", "20:00"], "2026-11-28")],
        ...overrides,
      };
    }

    async function settle(medicineId: string, localDue: string, takenAt: string | null) {
      const { doses } = await client.history(localDue.slice(0, 10));
      const dose = doses.find(
        (found) => found.medicineId === medicineId && found.localDue === localDue,
      );
      await client.editDose(dose!.id, {
        version: dose!.version,
        ...(takenAt === null
          ? { status: "skipped" as const }
          : { status: "taken" as const, takenAt: `${takenAt}:00-03:00` }),
      });
    }

    async function refill(
      medicineId: string,
      occurredAt: string,
      priceCents: number,
      currency: string,
    ) {
      await client.recordStock(medicineId, {
        id: client.newId(),
        kind: "refill",
        quantity: 30,
        priceCents,
        currency,
        occurredAt,
      });
    }

    async function seed() {
      const losartana = await client.createMedicine(medicine({}));
      const dipirona = await client.createMedicine(
        medicine({ name: "Dipirona", schedules: [daily(client.newId(), ["09:00"], "2026-11-28")] }),
      );
      clock.now = evening;
      await settle(losartana.id, "2026-11-28T08:00", "2026-11-28T08:10");
      await settle(losartana.id, "2026-11-28T20:00", "2026-11-28T21:00");
      await settle(losartana.id, "2026-11-29T08:00", null);
      await settle(dipirona.id, "2026-11-28T09:00", "2026-11-28T09:00");
      await refill(losartana.id, "2026-11-30T12:00:00-03:00", 2000, "BRL");
      await refill(losartana.id, "2026-12-02T12:00:00-03:00", 3000, "BRL");
      await refill(dipirona.id, "2026-12-01T12:00:00-03:00", 1000, "USD");
      await client.archiveMedicine(dipirona.id);
      return { losartana, dipirona };
    }

    test("REP-1, REP-4 and REP-5: a week of settled doses, archived medicines included, by day", async () => {
      const { losartana, dipirona } = await seed();
      const week = await client.report({ period: "week" });
      expect(week).toMatchObject({
        period: "week",
        medicineId: null,
        fromDate: "2026-11-28",
        toDate: "2026-12-04",
        timeZone: saoPaulo,
        streakDays: 0,
        outcomes: { onTime: 2, late: 1, missed: 8, skipped: 1, total: 12, onTimePercent: 17 },
      });
      expect(
        week.byMedicine.map((entry) => [entry.medicineId, entry.archived, counts(entry)]),
      ).toEqual([
        [dipirona.id, true, [1, 0, 3, 0]],
        [losartana.id, false, [1, 1, 5, 1]],
      ]);
      expect(week.timeline).toHaveLength(7);
      expect(week.timeline[0]).toMatchObject({
        startDate: "2026-11-28",
        endDate: "2026-11-28",
        onTime: 2,
        late: 1,
        missed: 0,
      });
      const month = await client.report({ period: "month" });
      expect([month.fromDate, month.timeline.length]).toEqual(["2026-11-05", 30]);
      expect((await client.report({ period: "six_months" })).timeline).toHaveLength(26);
      expect((await client.report({ period: "year" })).timeline).toHaveLength(12);
    });

    test("REP-6: refills of R$ 20 and R$ 30 total R$ 50, with dollars kept apart", async () => {
      const { losartana, dipirona } = await seed();
      const { spending } = await client.report({ period: "month" });
      expect(
        spending.map(({ currency, totalCents, byMedicine }) => [currency, totalCents, byMedicine]),
      ).toEqual([
        ["BRL", 5000, [{ medicineId: losartana.id, totalCents: 5000 }]],
        ["USD", 1000, [{ medicineId: dipirona.id, totalCents: 1000 }]],
      ]);
    });

    test("REP-2 and MPG-3: one medicine narrows every count, and an unknown one answers 404", async () => {
      const { losartana } = await seed();
      const own = await client.report({ period: "month", medicineId: losartana.id });
      expect(counts(own.outcomes)).toEqual([1, 1, 5, 1]);
      expect(own.byMedicine.map(({ medicineId }) => medicineId)).toEqual([losartana.id]);
      expect(own.spending.map(({ currency, totalCents }) => [currency, totalCents])).toEqual([
        ["BRL", 5000],
      ]);
      await rejectsWith(
        client.report({ period: "month", medicineId: crypto.randomUUID() }),
        404,
        "medicine_not_found",
      );
    });

    test("RHY-1 and RHY-2: the rhythm counts every medicine since the first dose", async () => {
      const { losartana, dipirona } = await seed();
      const rhythm = await client.rhythm();
      expect(rhythm).toMatchObject({
        today: "2026-12-04",
        timeZone: saoPaulo,
        streak: { current: 0, longest: 0 },
        onTimePercent: 17,
        takenTotal: 3,
      });
      expect(rhythm.calendar).toHaveLength(84);
      expect(rhythm.calendar.at(-7)).toEqual({
        date: "2026-11-28",
        due: 3,
        taken: 3,
        completeness: "all",
      });
      expect(rhythm.calendar.at(-6)).toMatchObject({ due: 3, taken: 0, completeness: "none" });
      expect(rhythm.months).toMatchObject({
        thisMonth: { fromDate: "2026-12-01", toDate: "2026-12-04" },
        lastMonth: { fromDate: "2026-11-01", toDate: "2026-11-04" },
      });
      expect(
        rhythm.months.byMedicine.map(({ medicineId, onTimePercent, difference }) => [
          medicineId,
          onTimePercent,
          difference,
        ]),
      ).toEqual([
        [dipirona.id, 0, null],
        [losartana.id, 0, null],
      ]);
      await client.signOut();
      await rejectsWith(client.rhythm(), 401, "not_signed_in");
    });

    test("RHY-3 and RHY-4: the 50th dose opens a chapter, and the phone's sentences are kept once", async () => {
      await fiftyTaken(client, clock, async () => {
        expect((await client.rhythmProfile()).chapters).toEqual([]);
      });
      const profile = await client.rhythmProfile();
      expect(profile).toMatchObject({ takenTotal: 50, next: { milestone: 200, remaining: 150 } });
      const [chapter] = profile.chapters;
      expect(chapter).toMatchObject({ milestone: 50, sentences: null });
      const streak = chapter!.facts.find((fact) => fact.kind === "longestStreak");
      expect(streak).toMatchObject({ streakDays: 5 });
      const sentences = chapter!.facts.map((fact) =>
        fact.kind === "longestStreak"
          ? `${fact.streakDays} days in a row.`
          : "onTimePercent" in fact
            ? `${fact.onTimePercent}% on time.`
            : "A good start.",
      );
      expect(await client.writeChapter(50, { sentences })).toEqual({ ...chapter, sentences });
      expect(
        await client.writeChapter(50, { sentences: sentences.map((line) => `Again: ${line}`) }),
      ).toMatchObject({ sentences });
      expect((await client.rhythmProfile()).chapters[0]?.sentences).toEqual(sentences);
      await rejectsWith(client.writeChapter(200, { sentences: null }), 404, "chapter_not_found");
    });

    test("RHY-5: last month's summary reads back, and its sentences are kept once", async () => {
      clock.now = "2026-11-30T10:00:00.000Z";
      const times = Array.from(
        { length: 10 },
        (_, index) => `08:${String(index * 5).padStart(2, "0")}`,
      );
      const losartana = await client.createMedicine({
        id: client.newId(),
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), times, "2026-11-30")],
      });
      clock.now = "2026-11-30T13:00:00.000Z";
      await client.day("2026-11-30");
      const { doses } = await client.history("2026-11-30");
      await client.takeDoses({
        doses: doses
          .filter(({ medicineId }) => medicineId === losartana.id)
          .map(({ id, version }) => ({ id, version })),
        takenAt: "2026-11-30T08:05:00-03:00",
      });
      clock.now = novemberSummaryAt;
      await rejectsWith(client.rhythmMonth("2026-11"), 404, "month_not_found");

      await summarizeNovember(client);

      const month = await client.rhythmMonth("2026-11");
      expect(month).toMatchObject({
        month: "2026-11",
        due: 10,
        onTime: 10,
        onTimePercent: 100,
        difference: null,
        sentences: null,
      });
      expect(month.badges).toContain("takenTotal10");
      expect(month.facts.length).toBeGreaterThan(0);
      const sentences = month.facts.map((fact) =>
        "onTimePercent" in fact ? `${fact.onTimePercent}% on time.` : "A good month.",
      );
      expect(await client.writeMonth("2026-11", { sentences })).toEqual({ ...month, sentences });
      expect(
        await client.writeMonth("2026-11", {
          sentences: sentences.map((line) => `Again: ${line}`),
        }),
      ).toMatchObject({ sentences });
      expect((await client.rhythmMonth("2026-11")).sentences).toEqual(sentences);
      await rejectsWith(client.writeMonth("2026-10", { sentences: null }), 404, "month_not_found");
    });

    test("HIS-5: the doctor's PDF comes back in each language", async () => {
      const { losartana } = await seed();
      for (const language of ["en", "pt-BR"] as const) {
        const bytes = await client.reportPdf({ period: "month", language });
        const text = new TextDecoder("latin1").decode(bytes);
        expect(text.startsWith("%PDF-")).toBe(true);
        expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
      }
      await rejectsWith(
        client.reportPdf({ period: "month", language: "en", medicineId: crypto.randomUUID() }),
        404,
        "medicine_not_found",
      );
      await rejectsWith(
        client.reportPdf({ period: "month", language: "fr" as "en", medicineId: losartana.id }),
        400,
        "invalid_input",
      );
    });
  });
}
