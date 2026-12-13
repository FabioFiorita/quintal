import type { CreateMedicine, Dose, Today } from "@capshug/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import {
  asNeeded,
  daily,
  rejectsWith,
  saoPaulo,
  sequentialIds,
  start,
  type SuiteClock,
} from "../../medicines/adapters/testing.ts";

const today = "2026-12-04";

function versions(doses: readonly Dose[]) {
  return doses.map(({ id, version }) => ({ id, version }));
}

function pending(day: Today) {
  return day.groups.flatMap(({ doses }) => doses);
}

export function testCapshugDoses(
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
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), ["08:00"])],
        ...overrides,
      };
    }

    test("a second pause keeps the first pause's doses off Today after resuming", async () => {
      const made = await client.createMedicine(
        medicine({ schedules: [daily(client.newId(), ["10:00", "14:00", "18:00"])] }),
      );
      clock.now = "2026-12-04T12:00:00.000Z";
      await client.pauseMedicine(made.id, { until: "2026-12-04T14:00:00.000Z" });
      clock.now = "2026-12-04T16:00:00.000Z";
      await client.pauseMedicine(made.id, { until: "2026-12-04T18:00:00.000Z" });
      clock.now = "2026-12-04T19:00:00.000Z";
      const day = await client.day(today);
      expect(day.missed).toEqual([]);
      expect(day.groups.map((group) => group.time)).toEqual(["18:00"]);
    });

    test("switching to as needed clears the overdue morning dose", async () => {
      const id = client.newId();
      const made = await client.createMedicine(medicine({ schedules: [daily(id, ["08:00"])] }));
      clock.now = "2026-12-04T13:00:00.000Z";
      await client.updateMedicine(made.id, { version: made.version, schedules: [asNeeded(id)] });
      expect(pending(await client.day(today))).toEqual([]);
    });

    test("switching to as needed also clears an overdue evening dose from yesterday", async () => {
      const id = client.newId();
      const made = await client.createMedicine(medicine({ schedules: [daily(id, ["22:00"])] }));
      clock.now = "2026-12-05T10:00:00.000Z";
      expect(pending(await client.day("2026-12-05"))[0]?.status).toBe("late");
      await client.updateMedicine(made.id, { version: made.version, schedules: [asNeeded(id)] });
      expect(pending(await client.day("2026-12-05"))).toEqual([]);
    });

    test("switching to an interval plans only times from the edit onward", async () => {
      const id = client.newId();
      const made = await client.createMedicine(medicine({ schedules: [daily(id, ["20:00"])] }));
      clock.now = "2026-12-04T18:00:00.000Z";
      await client.updateMedicine(made.id, {
        version: made.version,
        schedules: [
          {
            id,
            kind: "interval",
            startsOn: today,
            first: { time: "06:00", amount: 1 },
            everyHours: 6,
          },
        ],
      });
      const day = await client.day(today);
      expect(day.missed).toEqual([]);
      expect(day.groups.map((group) => group.time)).toEqual(["18:00"]);
    });

    function afterLast(id: string) {
      return {
        id,
        kind: "after_last" as const,
        startsOn: today,
        everyHours: 8,
        first: { time: "08:00", amount: 1 },
      };
    }

    test("switching from after last to fixed times clears the overdue dose following a take", async () => {
      const id = client.newId();
      const made = await client.createMedicine(medicine({ schedules: [afterLast(id)] }));
      clock.now = "2026-12-04T11:00:00.000Z";
      await client.takeDoses({
        doses: versions(pending(await client.day(today))),
        takenAt: clock.now,
      });
      clock.now = "2026-12-04T20:00:00.000Z";
      expect(pending(await client.day(today))[0]?.status).toBe("late");
      await client.updateMedicine(made.id, {
        version: made.version,
        schedules: [daily(id, ["18:00"])],
      });
      expect((await client.day(today)).groups.map((group) => group.time)).toEqual(["18:00"]);
    });

    test("an overdue first dose stays on Today but is never the next dose, even during a timed pause", async () => {
      const made = await client.createMedicine(
        medicine({ schedules: [afterLast(client.newId())] }),
      );
      clock.now = "2026-12-04T18:30:00.000Z";
      expect(pending(await client.day(today))[0]?.status).toBe("late");
      const [current] = await client.listMedicines();
      const paused = await client.pauseMedicine(made.id, { until: "2026-12-04T20:00:00.000Z" });
      expect([current?.nextDoseAt, paused.nextDoseAt]).toEqual([null, null]);
    });

    test("a course's exclusive midnight is neither planned nor offered as next", async () => {
      const made = await client.createMedicine(
        medicine({
          schedules: [daily(client.newId(), ["00:00"])],
          courseEndsAt: "2026-12-05T03:00:00.000Z",
        }),
      );
      expect(made.nextDoseAt).toBeNull();
      expect(pending(await client.day("2026-12-05"))).toEqual([]);
    });

    test("a schedule cannot start on the day after the last course day", async () => {
      await rejectsWith(
        client.createMedicine(
          medicine({
            schedules: [daily(client.newId(), ["08:00"], "2026-12-05")],
            courseEndsAt: "2026-12-05T03:00:00.000Z",
          }),
        ),
        400,
        "schedule_starts_after_course_end",
      );
    });

    test("MED-5: by next dose, then as-needed and paused", async () => {
      await client.createMedicine(
        medicine({ name: "Eight", schedules: [daily(client.newId(), ["08:00"])] }),
      );
      await client.createMedicine(
        medicine({ name: "Seven", schedules: [daily(client.newId(), ["07:00"])] }),
      );
      await client.createMedicine(
        medicine({ name: "As needed", schedules: [asNeeded(client.newId())] }),
      );
      const paused = await client.createMedicine(
        medicine({ name: "A paused one", schedules: [daily(client.newId(), ["06:00"])] }),
      );
      await client.pauseMedicine(paused.id, { until: null });
      const listed = await client.listMedicines();
      expect(listed.map(({ name, nextDoseAt }) => [name, nextDoseAt])).toEqual([
        ["Seven", "2026-12-04T10:00:00.000Z"],
        ["Eight", "2026-12-04T11:00:00.000Z"],
        ["As needed", null],
        ["A paused one", null],
      ]);
    });

    test("Today groups the day's doses by time and counts what's left", async () => {
      for (const name of ["A", "B"]) await client.createMedicine(medicine({ name }));
      await client.createMedicine(
        medicine({ name: "C", schedules: [daily(client.newId(), ["20:00"])] }),
      );
      const day = await client.day(today);
      expect(day.groups.map(({ time, dueAt, doses }) => [time, dueAt, doses.length])).toEqual([
        ["08:00", "2026-12-04T11:00:00.000Z", 2],
        ["20:00", "2026-12-04T23:00:00.000Z", 1],
      ]);
      expect(day.groups[0]?.doses[0]).toMatchObject({
        status: "pending",
        localDue: "2026-12-04T08:00",
        amount: 1,
        source: "schedule",
        version: 1,
      });
      expect(day).toMatchObject({ timeZone: saoPaulo, missed: [], done: [], left: 3 });
    });

    test("MED-5: medicines with a next dose come first, by when it's due", async () => {
      await client.createMedicine(
        medicine({ name: "Late", schedules: [daily(client.newId(), ["08:00"])] }),
      );
      await client.createMedicine(
        medicine({ name: "Early", schedules: [daily(client.newId(), ["07:30"])] }),
      );
      await client.createMedicine(
        medicine({ name: "Any time", schedules: [asNeeded(client.newId())] }),
      );
      const medicines = await client.listMedicines();
      expect(medicines.map(({ name, nextDoseAt }) => [name, nextDoseAt])).toEqual([
        ["Early", "2026-12-04T10:30:00.000Z"],
        ["Late", "2026-12-04T11:00:00.000Z"],
        ["Any time", null],
      ]);
    });

    test("Took all takes every dose of a group at the time given, and stock drops for each", async () => {
      const made = [
        await client.createMedicine(medicine({ name: "A", stock: 10 })),
        await client.createMedicine(medicine({ name: "B", stock: 10 })),
      ];
      clock.now = "2026-12-04T11:10:00.000Z";
      const group = pending(await client.day(today));
      const takenAt = "2026-12-04T11:05:00.000Z";
      const changes = await client.takeDoses({ doses: versions(group), takenAt });
      expect(
        changes.doses.map(({ status, takenAt: at, timing, version }) => [
          status,
          at,
          timing,
          version,
        ]),
      ).toEqual([
        ["taken", takenAt, "on_time", 2],
        ["taken", takenAt, "on_time", 2],
      ]);
      expect(changes.medicines.map(({ id, stock, boxSize }) => [id, stock, boxSize])).toEqual(
        made.map(({ id }) => [id, 9, 10]),
      );
      const day = await client.day(today);
      expect(day).toMatchObject({ groups: [], left: 0 });
      expect(day.done.map(({ status }) => status)).toEqual(["taken", "taken"]);
    });

    test("a stale version answers dose_changed and records nothing; taking twice is fine", async () => {
      await client.createMedicine(medicine());
      const [dose] = pending(await client.day(today));
      await client.takeDoses({ doses: versions([dose!]), takenAt: start });
      await client.takeDoses({ doses: versions([dose!]), takenAt: start });
      await client.undoDoses({ doses: [{ id: dose!.id, version: 2 }] });
      await rejectsWith(
        client.takeDoses({ doses: versions([dose!]), takenAt: start }),
        409,
        "dose_changed",
      );
      expect(pending(await client.day(today))).toMatchObject([{ id: dose!.id, version: 3 }]);
      await rejectsWith(
        client.skipDoses({ doses: [{ id: "00000000-0000-4000-8000-999999999999", version: 1 }] }),
        404,
        "dose_not_found",
      );
    });

    test("skip leaves the stock alone; undo brings a taken dose and its stock back", async () => {
      const made = await client.createMedicine(
        medicine({ stock: 5, schedules: [daily(client.newId(), ["08:00", "20:00"])] }),
      );
      const [morning, evening] = pending(await client.day(today));
      const skipped = await client.skipDoses({ doses: versions([morning!]) });
      expect(skipped.doses).toMatchObject([{ status: "skipped", takenAt: null, timing: null }]);
      expect(skipped.medicines).toMatchObject([{ id: made.id, stock: 5 }]);
      const taken = await client.takeDoses({ doses: versions([evening!]), takenAt: start });
      expect(taken.medicines).toMatchObject([{ stock: 4, boxSize: 5 }]);
      const undone = await client.undoDoses({ doses: versions(taken.doses) });
      expect(undone.doses).toMatchObject([{ id: evening!.id, status: "pending", takenAt: null }]);
      expect(undone.medicines).toMatchObject([{ stock: 5, boxSize: 5 }]);
    });

    test("an as-needed dose is recorded with its amount, once per id, and Undo deletes it", async () => {
      const made = await client.createMedicine(
        medicine({ stock: 10, schedules: [asNeeded(client.newId())] }),
      );
      const dose = { id: client.newId(), amount: 2, takenAt: start };
      const taken = await client.takeAsNeeded(made.id, dose);
      expect(taken.doses).toMatchObject([
        { id: dose.id, amount: 2, status: "taken", source: "as_needed", scheduleId: null },
      ]);
      expect(taken.medicines).toMatchObject([{ stock: 8 }]);
      expect(await client.takeAsNeeded(made.id, dose)).toMatchObject({ medicines: [{ stock: 8 }] });
      expect((await client.day(today)).done).toMatchObject([{ id: dose.id }]);
      const scheduled = await client.createMedicine(medicine({ name: "Scheduled" }));
      await rejectsWith(
        client.takeAsNeeded(scheduled.id, { id: client.newId(), amount: 1 }),
        409,
        "medicine_not_as_needed",
      );
      const undone = await client.undoDoses({ doses: versions(taken.doses) });
      expect(undone.doses).toEqual([]);
      expect(undone.medicines).toMatchObject([{ stock: 10 }]);
      expect((await client.day(today)).done).toEqual([]);
    });

    test("history: an earlier day keeps what was taken on it", async () => {
      await client.createMedicine(medicine());
      const [dose] = pending(await client.day(today));
      await client.takeDoses({ doses: versions([dose!]), takenAt: "2026-12-04T11:02:00.000Z" });
      clock.now = "2026-12-05T13:00:00.000Z";
      const yesterday = await client.day(today);
      expect(yesterday.done).toMatchObject([{ id: dose!.id, status: "taken" }]);
      expect(yesterday.groups).toEqual([]);
    });
  });
}
