import type { RegisterDevice, Today } from "@capshug/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import {
  daily,
  rejectsWith,
  saoPaulo,
  sequentialIds,
  start,
  type SuiteClock,
} from "../../medicines/adapters/testing.ts";

const eightAm = "2026-12-04T11:00:00.000Z";

function due(day: Today) {
  return day.groups.flatMap(({ doses }) => doses.map(({ id, version }) => ({ id, version })));
}

export function testCapshugReminders(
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

    function phone(overrides: Partial<RegisterDevice> = {}): RegisterDevice {
      return {
        id: "11111111-1111-4111-8111-111111111111",
        pushToken: "ExponentPushToken[phone]",
        platform: "ios",
        language: "pt-BR",
        criticalAlertsEnabled: false,
        ...overrides,
      };
    }

    test("registering again updates the device instead of adding one", async () => {
      await client.registerDevice(phone());
      clock.now = eightAm;
      const updated = await client.registerDevice(
        phone({ language: "en", criticalAlertsEnabled: true }),
      );
      expect(updated).toMatchObject({
        language: "en",
        criticalAlertsEnabled: true,
        createdAt: start,
        updatedAt: eightAm,
      });
      expect(await client.listDevices()).toEqual([updated]);
    });

    test("REM-5 and TOD-9: snoozing brings the reminder back later and keeps the version", async () => {
      await client.createMedicine({
        id: client.newId(),
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), ["08:00"])],
      });
      clock.now = eightAm;
      const doses = due(await client.day("2026-12-04"));

      const { doses: snoozed } = await client.snoozeDoses({ doses, minutes: 15 });

      expect(snoozed).toMatchObject([{ snoozedUntil: "2026-12-04T11:15:00.000Z", version: 1 }]);
      const tapped = (
        await client.snoozeDoses({ doses, minutes: 5, snoozedAt: "2026-12-04T10:58:00.000Z" })
      ).doses;
      expect(tapped).toMatchObject([{ snoozedUntil: "2026-12-04T11:03:00.000Z", version: 1 }]);
      await rejectsWith(client.snoozeDoses({ doses, minutes: 10 as 5 }), 400, "invalid_input");
      await client.takeDoses({ doses });
      const [taken] = (await client.snoozeDoses({ doses, minutes: 5 })).doses;
      expect(taken).toMatchObject({ status: "taken", snoozedUntil: null });
    });

    test("REM-14: a paused medicine's dose can't be snoozed", async () => {
      const medicine = await client.createMedicine({
        id: client.newId(),
        name: "Losartana",
        form: "pill",
        schedules: [daily(client.newId(), ["08:00"])],
      });
      clock.now = eightAm;
      const doses = due(await client.day("2026-12-04"));
      clock.now = "2026-12-04T11:05:00.000Z";
      await client.pauseMedicine(medicine.id, { until: null });
      await rejectsWith(client.snoozeDoses({ doses, minutes: 5 }), 409, "medicine_paused");
    });
  });
}
