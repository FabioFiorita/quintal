import type { LegacyImportPayload } from "@capshug/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import type { CapshugClientSources } from "../../medicines/adapters/local.ts";
import {
  asNeeded,
  rejectsWith,
  saoPaulo,
  sequentialIds,
  type SuiteClock,
} from "../../medicines/adapters/testing.ts";

export interface LegacyImportSetup {
  client: CapshugClient;
  subscribe: () => void | Promise<void>;
}

const evening = "2026-12-04T22:00:00.000Z";
const losartanaSchedule = "20000000-0000-4000-8000-000000000001";
const dipironaSchedule = "20000000-0000-4000-8000-000000000002";

export const legacySeed = {
  sourceVersion: "5.x",
  timeZone: saoPaulo,
  medicines: [
    {
      name: "Losartana",
      strength: "50 mg",
      form: "pill",
      status: "active",
      stock: 40,
      schedules: [
        {
          id: losartanaSchedule,
          kind: "times",
          startsOn: "2026-11-01",
          times: [
            { time: "08:00", amount: 1 },
            { time: "20:00", amount: 1 },
          ],
          every: 1,
          unit: "day",
        },
      ],
      doses: [
        {
          scheduleId: losartanaSchedule,
          dueAt: "2026-12-03T11:00:00.000Z",
          amount: 1,
          status: "taken",
          takenAt: "2026-12-03T11:10:00.000Z",
        },
        {
          scheduleId: losartanaSchedule,
          dueAt: "2026-12-03T23:00:00.000Z",
          amount: 1,
          status: "taken",
          takenAt: "2026-12-04T01:00:00.000Z",
        },
        {
          scheduleId: losartanaSchedule,
          dueAt: "2026-12-04T11:00:00.000Z",
          amount: 1,
          status: "skipped",
        },
      ],
      refills: [
        {
          quantity: 30,
          priceCents: 2590,
          currency: "BRL",
          occurredAt: "2026-12-01T15:00:00.000Z",
        },
      ],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      name: "Dipirona",
      form: "pill",
      status: "paused",
      pausedUntil: null,
      schedules: [{ id: dipironaSchedule, kind: "as_needed", startsOn: "2026-11-01" }],
      doses: [
        {
          scheduleId: null,
          dueAt: "2026-12-02T18:00:00.000Z",
          amount: 2,
          status: "taken",
        },
      ],
      refills: [],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
  ],
  badges: [{ badge: "takenTotal10", earnedAt: "2026-11-20T12:00:00.000Z" }],
} satisfies LegacyImportPayload;

export function testLegacyImport(
  name: string,
  signedInWithoutSubscription: (sources: CapshugClientSources) => Promise<LegacyImportSetup>,
) {
  describe(name, () => {
    const clock: SuiteClock = { now: evening };
    let setup: LegacyImportSetup;
    let client: CapshugClient;

    beforeEach(async () => {
      clock.now = evening;
      setup = await signedInWithoutSubscription({
        now: () => clock.now,
        newId: sequentialIds(),
        timeZone: () => saoPaulo,
      });
      client = setup.client;
    });

    const receipt = {
      importedAt: evening,
      sourceVersion: "5.x",
      medicinesCount: 2,
      schedulesCount: 2,
      dosesCount: 4,
      refillsCount: 1,
      badgesCount: 1,
    };

    test("IMP-2: brings in medicines, doses, refills and badges before subscribing", async () => {
      expect(await client.legacyImportReceipt()).toBeNull();
      expect(await client.importLegacyData(legacySeed)).toEqual({
        ...receipt,
        alreadyImported: false,
      });
      expect(await client.legacyImportReceipt()).toEqual(receipt);

      const medicines = await client.listMedicines();
      expect(
        medicines.map(({ name, status, stock, boxSize, lastPrice }) => ({
          name,
          status,
          stock,
          boxSize,
          lastPrice,
        })),
      ).toEqual([
        {
          name: "Losartana",
          status: "active",
          stock: 40,
          boxSize: 40,
          lastPrice: { priceCents: 2590, currency: "BRL" },
        },
        { name: "Dipirona", status: "paused", stock: null, boxSize: null, lastPrice: null },
      ]);
      const [losartana, dipirona] = medicines;
      expect(losartana!.schedules[0]!.id).not.toBe(losartanaSchedule);

      const december3 = await client.history("2026-12-03");
      expect(
        december3.doses.map(({ localDue, status, timing }) => [localDue, status, timing]),
      ).toEqual([
        ["2026-12-03T08:00", "taken", "on_time"],
        ["2026-12-03T20:00", "taken", "late"],
      ]);
      expect((await client.history("2026-12-02")).doses).toMatchObject([
        { medicineId: dipirona!.id, source: "as_needed", amount: 2, localDue: "2026-12-02T15:00" },
      ]);
      expect((await client.history("2026-12-01")).refills).toMatchObject([
        { medicineId: losartana!.id, quantity: 30, priceCents: 2590, currency: "BRL" },
      ]);

      const today = await client.day("2026-12-04");
      expect(today.done.map(({ localDue, status }) => [localDue, status])).toEqual([
        ["2026-12-04T08:00", "skipped"],
      ]);
      expect(today.groups.flatMap(({ doses }) => doses.map(({ localDue }) => localDue))).toEqual([
        "2026-12-04T20:00",
      ]);

      expect(await client.report({ period: "week" })).toMatchObject({
        countsFrom: "2026-12-04",
        outcomes: { onTime: 0, late: 0, skipped: 1, asNeeded: 0 },
      });
      expect(await client.rhythm()).toMatchObject({ countsFrom: "2026-12-04", takenTotal: 3 });
      expect((await client.achievements()).earned).toEqual([
        { badge: "takenTotal10", earnedAt: "2026-11-20T12:00:00.000Z" },
      ]);
    });

    test("a pack the old history counted at 146 but showed 10 left is a pack of 10, and a correction by hand later keeps it", async () => {
      await client.importLegacyData({
        sourceVersion: "5.x",
        timeZone: saoPaulo,
        medicines: [
          {
            name: "Omeprazol",
            form: "capsule",
            status: "active",
            stock: 10,
            schedules: [{ id: dipironaSchedule, kind: "as_needed", startsOn: "2026-11-01" }],
            doses: [],
            refills: [{ quantity: 146, occurredAt: "2026-12-03T15:00:00.000Z" }],
            createdAt: "2026-11-01T12:00:00.000Z",
          },
        ],
        badges: [],
      });
      const [imported] = await client.listMedicines();
      expect(imported).toMatchObject({ stock: 10, boxSize: 10 });

      await setup.subscribe();
      clock.now = "2026-12-04T23:00:00.000Z";
      expect(
        await client.recordStock(imported!.id, { id: client.newId(), kind: "adjust", count: 7 }),
      ).toMatchObject({ stock: 7, boxSize: 10 });
    });

    test("30 left after 120 taken doses and no refill is a pack of 30, and the chapter and badges those doses passed are already open", async () => {
      const taken = Array.from({ length: 120 }, (_, index) => {
        const at = new Date(Date.parse("2026-11-01T12:00:00.000Z") + index * 6 * 3_600_000);
        return {
          scheduleId: dipironaSchedule,
          dueAt: at.toISOString(),
          amount: 1,
          status: "taken" as const,
          takenAt: at.toISOString(),
        };
      });
      await client.importLegacyData({
        sourceVersion: "5.x",
        timeZone: saoPaulo,
        medicines: [
          {
            name: "Losartana",
            form: "pill",
            status: "active",
            stock: 30,
            schedules: [{ id: dipironaSchedule, kind: "as_needed", startsOn: "2026-11-01" }],
            doses: taken,
            refills: [],
            createdAt: "2026-11-01T12:00:00.000Z",
          },
        ],
        badges: [],
      });
      expect(await client.listMedicines()).toMatchObject([{ stock: 30, boxSize: 30 }]);
      const profile = await client.rhythmProfile();
      expect(profile).toMatchObject({ takenTotal: 120, next: { milestone: 200 } });
      expect(profile.chapters.map(({ milestone }) => milestone)).toEqual([50]);
      await rejectsWith(client.writeChapter(50), 402, "subscription_required");
      expect(
        (await client.achievements()).earned
          .map(({ badge }) => badge)
          .filter((badge) => badge.startsWith("takenTotal")),
      ).toEqual(["takenTotal10", "takenTotal25", "takenTotal50", "takenTotal100"]);
    });

    test("a second try adds nothing and answers the first receipt", async () => {
      await client.importLegacyData(legacySeed);
      const before = await client.listMedicines();
      clock.now = "2026-12-05T10:00:00.000Z";
      const other = {
        ...legacySeed,
        sourceVersion: "4.x",
        medicines: [],
      } satisfies LegacyImportPayload;
      expect(await client.importLegacyData(other)).toEqual({ ...receipt, alreadyImported: true });
      expect(await client.importLegacyData(legacySeed)).toEqual({
        ...receipt,
        alreadyImported: true,
      });
      clock.now = evening;
      expect(await client.listMedicines()).toEqual(before);
    });

    function addMedicine(stock: number | null = null) {
      return client.createMedicine({
        id: client.newId(),
        name: "Vitamina D",
        stock,
        form: "pill",
        schedules: [asNeeded(client.newId())],
      });
    }

    test("an import with no medicines leaves the subscription requirement in place", async () => {
      await client.importLegacyData({ ...legacySeed, medicines: [] });
      await rejectsWith(addMedicine(), 402, "subscription_required");
      expect((await client.day("2026-12-04")).remindersStopReason).toBe("never_subscribed");
    });

    test("returning users keep reminders and can take, undo and skip without subscribing", async () => {
      await client.importLegacyData(legacySeed);
      const today = await client.day("2026-12-04");
      expect(today.remindersStopAt).toBeNull();
      expect(today.remindersStopReason).toBeNull();
      expect((await client.widgetSnapshot()).subscriptionRequired).toBe(false);
      const [due] = today.groups.flatMap(({ doses }) => doses);
      const taken = await client.takeDoses({ doses: [due!] });
      expect(taken.doses[0]?.status).toBe("taken");
      const undone = await client.undoDoses({ doses: taken.doses });
      await client.skipDoses({ doses: undone.doses });
      expect((await client.history("2026-12-04")).doses).toContainEqual(
        expect.objectContaining({ id: due!.id, status: "skipped" }),
      );
    });

    test("paused medicines count toward two, archived ones free a place until restored", async () => {
      await client.importLegacyData(legacySeed);
      const [losartana, dipirona] = await client.listMedicines();
      await client.updateMedicine(losartana!.id, { version: losartana!.version, name: "Losar" });
      await rejectsWith(addMedicine(), 402, "subscription_required");
      await client.archiveMedicine(dipirona!.id);
      const added = await addMedicine();
      await rejectsWith(client.restoreMedicine(dipirona!.id), 402, "subscription_required");
      await client.archiveMedicine(added.id);
      expect(await client.restoreMedicine(dipirona!.id)).toMatchObject({ status: "active" });
      await setup.subscribe();
      await client.restoreMedicine(added.id);
      expect(
        (await client.listMedicines()).filter(({ status }) => status !== "archived"),
      ).toHaveLength(3);
    });

    test("all three imported medicines stay until the person chooses one to archive", async () => {
      const third = {
        ...legacySeed.medicines[1]!,
        name: "Vitamina D",
        schedules: [asNeeded(client.newId())],
        doses: [],
      };
      await client.importLegacyData({ ...legacySeed, medicines: [...legacySeed.medicines, third] });
      const medicines = await client.listMedicines();
      expect(medicines.filter(({ status }) => status !== "archived")).toHaveLength(3);
      const day = await client.day("2026-12-04");
      expect(day.remindersStopReason).toBe("never_subscribed");
      const [due] = day.groups.flatMap(({ doses }) => doses);
      await rejectsWith(client.takeDoses({ doses: [due!] }), 402, "subscription_required");
      const extra = medicines.find(({ name }) => name === third.name)!;
      await rejectsWith(client.deleteMedicine(extra.id), 402, "subscription_required");
      await client.archiveMedicine(extra.id);
      expect((await client.day("2026-12-04")).remindersStopAt).toBeNull();
      expect((await client.takeDoses({ doses: [due!] })).doses[0]?.status).toBe("taken");
      expect(await client.listMedicines()).toContainEqual(
        expect.objectContaining({ id: extra.id, status: "archived" }),
      );
    });

    test("starting a medicine with counted stock needs a subscription, even at zero", async () => {
      await client.importLegacyData({ ...legacySeed, medicines: [legacySeed.medicines[0]!] });
      await rejectsWith(addMedicine(0), 402, "subscription_required");
      await rejectsWith(addMedicine(30), 402, "subscription_required");
      expect(await client.listMedicines()).toHaveLength(1);
      await setup.subscribe();
      expect(await addMedicine(30)).toMatchObject({ stock: 30 });
    });

    test("a successful import does not unlock paid features", async () => {
      await client.importLegacyData(legacySeed);
      const [losartana] = await client.listMedicines();
      await rejectsWith(
        client.reportPdf({ period: "week", language: "en" }),
        402,
        "subscription_required",
      );
      await rejectsWith(
        client.draftMedicines({ text: "Dipirona 500 mg" }),
        402,
        "subscription_required",
      );
      await rejectsWith(
        client.recordStock(losartana!.id, { id: client.newId(), kind: "adjust", count: 5 }),
        402,
        "subscription_required",
      );
      await setup.subscribe();
      expect(
        await client.recordStock(losartana!.id, { id: client.newId(), kind: "adjust", count: 5 }),
      ).toMatchObject({ stock: 5 });
    });

    test("needs the phone's time zone when the account has no medicines yet", async () => {
      const { timeZone: _timeZone, ...withoutTimeZone } = legacySeed;
      await rejectsWith(client.importLegacyData(withoutTimeZone), 400, "time_zone_required");
      expect(await client.legacyImportReceipt()).toBeNull();
      await rejectsWith(addMedicine(), 402, "subscription_required");
      await client.importLegacyData(legacySeed);
      expect((await client.day("2026-12-04")).remindersStopAt).toBeNull();
    });

    test("asks for a sign-in", async () => {
      await client.signOut();
      await rejectsWith(client.legacyImportReceipt(), 401, "not_signed_in");
      await rejectsWith(client.importLegacyData(legacySeed), 401, "not_signed_in");
    });
  });
}
