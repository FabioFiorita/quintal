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

    test("switching to as needed clears the overdue morning dose", async () => {
      const id = client.newId();
      const made = await client.createMedicine(medicine({ schedules: [daily(id, ["08:00"])] }));
      clock.now = "2026-12-04T13:00:00.000Z";
      await client.updateMedicine(made.id, { version: made.version, schedules: [asNeeded(id)] });
      expect(pending(await client.day(today))).toEqual([]);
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
  });
}
