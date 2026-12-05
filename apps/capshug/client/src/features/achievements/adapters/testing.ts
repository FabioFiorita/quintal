import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import {
  asNeeded,
  daily,
  rejectsWith,
  saoPaulo,
  sequentialIds,
  type SuiteClock,
} from "../../medicines/adapters/testing.ts";

const seeded = "2026-11-28T10:00:00.000Z";
const dates = ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"];
const secondEvening = "2026-12-02T23:10:00.000Z";

export function testCapshugAchievements(
  name: string,
  freshClient: (sources: CapshugClientSources) => CapshugClient | Promise<CapshugClient>,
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

    async function losartana() {
      const made = await client.createMedicine({
        id: client.newId(),
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), ["08:00", "20:00"], dates[0])],
      });
      for (const date of dates) {
        clock.now = `${date}T10:00:00.000Z`;
        await client.day(date);
      }
      clock.now = secondEvening;
      return made;
    }

    async function takeOnTime(medicineId: string, localDue: string) {
      const { doses } = await client.history(localDue.slice(0, 10));
      const dose = doses.find(
        (found) => found.medicineId === medicineId && found.localDue === localDue,
      );
      await client.editDose(dose!.id, {
        version: dose!.version,
        status: "taken",
        takenAt: `${localDue}:00-03:00`,
      });
    }

    test("starts with no badges and the first badge of each track next", async () => {
      expect(await client.achievements()).toEqual({
        earned: [],
        progress: {
          onTimeTotal: { current: 0, next: { badge: "onTimeTotal10", target: 10 } },
          onTimeStreak: { current: 0, next: { badge: "onTimeStreak3", target: 3 } },
          takenTotal: { current: 0, next: { badge: "takenTotal10", target: 10 } },
        },
      });
    });

    test("ACH-1 to ACH-4: taking the tenth dose on time earns badges that stay after it is undone", async () => {
      const made = await losartana();
      for (const date of dates.slice(0, 4)) {
        await takeOnTime(made.id, `${date}T08:00`);
        await takeOnTime(made.id, `${date}T20:00`);
      }
      await takeOnTime(made.id, "2026-12-02T08:00");
      const nine = await client.achievements();
      expect(nine.earned).toEqual([{ badge: "onTimeStreak3", earnedAt: secondEvening }]);
      expect(nine.progress.onTimeTotal).toEqual({
        current: 9,
        next: { badge: "onTimeTotal10", target: 10 },
      });

      const [tenth] = (await client.day("2026-12-02")).groups.flatMap(({ doses }) => doses);
      const taken = await client.takeDoses({
        doses: [{ id: tenth!.id, version: tenth!.version }],
      });
      const earned = [
        { badge: "onTimeTotal10", earnedAt: secondEvening },
        { badge: "onTimeStreak3", earnedAt: secondEvening },
        { badge: "takenTotal10", earnedAt: secondEvening },
      ];
      expect((await client.achievements()).earned).toEqual(earned);

      await client.undoDoses({ doses: [{ id: tenth!.id, version: taken.doses[0]!.version }] });
      const undone = await client.achievements();
      expect(undone.earned).toEqual(earned);
      expect(undone.progress).toEqual({
        onTimeTotal: { current: 9, next: { badge: "onTimeTotal25", target: 25 } },
        onTimeStreak: { current: 5, next: { badge: "onTimeStreak7", target: 7 } },
        takenTotal: { current: 9, next: { badge: "takenTotal25", target: 25 } },
      });

      const dipirona = await client.createMedicine({
        id: client.newId(),
        name: "Dipirona",
        form: "pill",
        schedules: [asNeeded(client.newId())],
      });
      await client.takeAsNeeded(dipirona.id, { id: client.newId(), amount: 1 });
      expect((await client.achievements()).progress.takenTotal.current).toBe(10);
    });

    test("asks for an account", async () => {
      await client.signOut();
      await rejectsWith(client.achievements(), 401, "not_signed_in");
    });
  });
}
