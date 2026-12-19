import type { CreateMedicine, Dose } from "@capshug/contracts";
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
const nextDay = "2026-12-05T13:00:00.000Z";

function versions(doses: readonly Dose[]) {
  return doses.map(({ id, version }) => ({ id, version }));
}

export function testCapshugHistory(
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
        stock: 30,
        schedules: [daily(client.newId(), ["08:00", "20:00"])],
        ...overrides,
      };
    }

    async function takenMorning() {
      const made = await client.createMedicine(medicine());
      const [morning] = (await client.history(today)).doses;
      const { doses } = await client.takeDoses({
        doses: versions([morning!]),
        takenAt: "2026-12-04T11:00:00.000Z",
      });
      return { made, dose: doses[0]! };
    }

    async function refill(medicineId: string, quantity = 30) {
      const id = client.newId();
      await client.recordStock(medicineId, {
        id,
        kind: "refill",
        quantity,
        priceCents: 2490,
        currency: "BRL",
      });
      return id;
    }

    test("HIS-1: an earlier day keeps its doses and refills, archived medicines included", async () => {
      const { made, dose } = await takenMorning();
      const refillId = await refill(made.id);
      clock.now = nextDay;
      await client.archiveMedicine(made.id);
      const day = await client.history(today);
      expect(day).toMatchObject({ date: today, timeZone: saoPaulo });
      expect(day.doses.map(({ id, status }) => [id, status])).toEqual([
        [dose.id, "taken"],
        [expect.any(String), "missed"],
      ]);
      expect(day.refills).toEqual([
        {
          id: refillId,
          medicineId: made.id,
          quantity: 30,
          priceCents: 2490,
          currency: "BRL",
          occurredAt: start,
        },
      ]);
      expect(await client.history("2026-12-03")).toMatchObject({ doses: [], refills: [] });
    });

    test("HIS-2: 08:00 moved to 08:45 counts late; a new amount and a delete keep stock right", async () => {
      const { made, dose } = await takenMorning();
      clock.now = nextDay;
      const late = await client.editDose(dose.id, {
        version: dose.version,
        takenAt: "2026-12-04T08:45:00-03:00",
      });
      expect(late.doses).toMatchObject([{ timing: "late", takenAt: "2026-12-04T11:45:00.000Z" }]);
      expect(late.medicines).toMatchObject([{ id: made.id, stock: 29 }]);
      const doubled = await client.editDose(dose.id, {
        version: late.doses[0]!.version,
        amount: 2,
      });
      expect(doubled.medicines).toMatchObject([{ stock: 28 }]);
      await rejectsWith(
        client.editDose(dose.id, { version: dose.version, amount: 1 }),
        409,
        "dose_changed",
      );
      const deleted = await client.deleteDoses({ doses: versions(doubled.doses) });
      expect(deleted).toMatchObject({ doses: [], medicines: [{ stock: 30 }] });
      expect((await client.history(today)).doses.map(({ status }) => status)).toEqual(["missed"]);
    });

    test("HIS-3: a missed dose marked taken at 09:10 shows taken, and stock drops", async () => {
      await client.createMedicine(medicine());
      clock.now = nextDay;
      const [missed, evening] = (await client.history(today)).doses;
      expect([missed?.status, evening?.status]).toEqual(["missed", "missed"]);
      const taken = await client.editDose(missed!.id, {
        version: missed!.version,
        status: "taken",
        takenAt: "2026-12-04T09:10:00-03:00",
      });
      expect(taken.doses).toMatchObject([{ status: "taken", timing: "late" }]);
      expect(taken.medicines).toMatchObject([{ stock: 29 }]);
      const skipped = await client.editDose(evening!.id, {
        version: evening!.version,
        status: "skipped",
      });
      expect(skipped.medicines).toMatchObject([{ stock: 29 }]);
      expect((await client.history(today)).doses.map(({ status }) => status)).toEqual([
        "taken",
        "skipped",
      ]);
      await rejectsWith(
        client.editDose(evening!.id, { version: 2, status: "skipped", takenAt: start }),
        400,
        "invalid_input",
      );
    });

    test("an as-needed dose moves to the day it was really taken", async () => {
      const made = await client.createMedicine(
        medicine({ name: "Dipirona", schedules: [asNeeded(client.newId())] }),
      );
      const { doses } = await client.takeAsNeeded(made.id, { id: client.newId(), amount: 1 });
      await client.editDose(doses[0]!.id, { version: 1, takenAt: "2026-12-03T21:00:00-03:00" });
      expect((await client.history(today)).doses).toEqual([]);
      expect((await client.history("2026-12-03")).doses).toMatchObject([
        { id: doses[0]!.id, localDue: "2026-12-03T21:00" },
      ]);
    });

    test("HIS-4: a refill edited from 30 to 20, then deleted, takes its stock with it", async () => {
      const made = await client.createMedicine(medicine({ stock: 5 }));
      const refillId = await refill(made.id);
      expect(await client.editRefill(refillId, { quantity: 20 })).toMatchObject({
        stock: 25,
        lastPrice: { priceCents: 2490, currency: "BRL" },
      });
      expect((await client.history(today)).refills).toMatchObject([{ quantity: 20 }]);
      expect(await client.deleteRefill(refillId)).toMatchObject({ stock: 5 });
      expect((await client.history(today)).refills).toEqual([]);
      await rejectsWith(client.deleteRefill(refillId), 404, "refill_not_found");
    });

    test("TOD-14: a refill made smaller or deleted after doses used it stops the stock at 0", async () => {
      const made = await client.createMedicine(medicine({ stock: 0 }));
      const refillId = await refill(made.id, 2);
      const [morning] = (await client.history(today)).doses;
      await client.takeDoses({ doses: versions([morning!]), takenAt: "2026-12-04T11:00:00.000Z" });
      expect(await client.editRefill(refillId, { quantity: 0.5 })).toMatchObject({ stock: 0 });
      expect(await client.editRefill(refillId, { quantity: 30 })).toMatchObject({ stock: 29.5 });
      expect(await client.deleteRefill(refillId)).toMatchObject({ stock: 0 });
    });

    test("MPG-1: a medicine's ended pauses come newest first, without the one in force", async () => {
      const made = await client.createMedicine(medicine());
      const pauses = async () => (await client.medicineActivity(made.id)).pauses;
      const first = { startsAt: "2026-12-05T10:00:00.000Z", endsAt: "2026-12-06T10:00:00.000Z" };
      const second = { startsAt: "2026-12-08T10:00:00.000Z", endsAt: "2026-12-09T03:00:00.000Z" };
      clock.now = first.startsAt;
      await client.pauseMedicine(made.id, { until: null });
      expect(await pauses()).toEqual([]);
      clock.now = first.endsAt;
      await client.resumeMedicine(made.id);
      clock.now = second.startsAt;
      await client.pauseMedicine(made.id, { until: second.endsAt });
      expect(await pauses()).toEqual([first]);
      clock.now = "2026-12-10T10:00:00.000Z";
      expect(await pauses()).toEqual([second, first]);
      await client.pauseMedicine(made.id, { until: null });
      expect(await pauses()).toEqual([second, first]);
    });
  });
}
