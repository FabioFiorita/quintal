import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { OldAppData } from "@quintal/import/device";
import { createLocalOldAppData, type OldAppFixture } from "@quintal/import/device/local";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import { phoneContainer, writeOldDatabase } from "@quintal/import/device/testing";
import { legacyImportPayloadSchema, normalizeLegacyImport } from "@capshug/contracts";
import { afterEach, describe, expect, test, vi } from "vitest";
import appGroup from "../../../app-group.json" with { type: "json" };
import {
  findOldCapshug,
  oldCapshug4Store,
  oldCapshugDatabase,
  type FoundOldCapshug,
} from "./find.ts";
import {
  capshug4EmptyStore,
  capshug4StillOnDevice,
  oldCapshugPhones,
  skippedMoveNothingYet,
  untidyMedicines,
  weeklyPhone,
  type OldCapshugPhone,
} from "./fixtures.ts";
import { capshug4StoreSchema, capshug500Schema, capshug501Schema } from "./testing.ts";

const phone = vi.hoisted(() => ({ root: "", settings: null as Record<string, unknown> | null }));

vi.mock("expo-file-system", async () =>
  (await import("@quintal/import/device/testing")).fileSystemOnDisk(() => phone.root),
);
vi.mock("expo-sqlite", async () => (await import("@quintal/import/device/testing")).sqliteOnNode());
vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
  Settings: { get: (key: string) => phone.settings?.[key] },
}));

const containers: ReturnType<typeof phoneContainer>[] = [];
afterEach(() => {
  for (const container of containers.splice(0)) container.remove();
});

const layouts: Partial<Record<OldCapshugPhone, string>> = { fiveZeroZero: capshug500Schema };

let copies = 0;

function iPhoneWith(fixture: OldAppFixture, layout = capshug501Schema): OldAppData {
  const container = phoneContainer();
  containers.push(container);
  phone.root = container.root;
  phone.settings =
    fixture.settings === null ? null : { AppleLanguages: ["pt-BR"], ...fixture.settings };
  for (const [name, tables] of Object.entries(fixture.files)) {
    if (fixture.unreadable?.includes(name)) {
      mkdirSync(container.applicationSupport, { recursive: true });
      writeFileSync(join(container.applicationSupport, name), "not a database");
      continue;
    }
    const older = name === oldCapshug4Store;
    writeOldDatabase(older ? container.appGroup(appGroup.id) : container.applicationSupport, {
      name,
      schema: older ? capshug4StoreSchema : layout,
      tables,
    }).abandon();
  }
  return createPhoneOldAppData({ newId: () => `copy-${(copies += 1)}` });
}

const fixture = (phone: OldCapshugPhone | OldAppFixture) =>
  typeof phone === "string" ? oldCapshugPhones[phone] : phone;

const phones = {
  "the files the medication app 5.x left on an iPhone": (phone: OldCapshugPhone | OldAppFixture) =>
    iPhoneWith(fixture(phone), typeof phone === "string" ? layouts[phone] : undefined),
  "a fixture": (phone: OldCapshugPhone | OldAppFixture) =>
    createLocalOldAppData(fixture(phone)).data,
};

let ids = 0;
const options = () => ({
  now: new Date(Date.UTC(2026, 11, 7, 12)),
  timeZone: "America/Sao_Paulo",
  currency: "BRL",
  unnamed: "Unnamed medicine",
  newId: () => `0b5e0000-0000-4000-8000-${String((ids += 1)).padStart(12, "0")}`,
});

function ready(found: FoundOldCapshug) {
  if (found.kind !== "ready")
    throw new Error(`Expected medicines ready to import, got ${found.kind}.`);
  return found;
}

const asServerSees = (found: FoundOldCapshug) =>
  normalizeLegacyImport(legacyImportPayloadSchema.parse(ready(found).payload));

const named = (found: FoundOldCapshug, name: string) => {
  const medicine = ready(found).payload.medicines.find((one) => one.name === name);
  if (!medicine) throw new Error(`No ${name} in the payload.`);
  return medicine;
};

describe.each(Object.entries(phones))("reading %s", (_, phoneWith) => {
  test("IMP-2: 5.0.1 medicines, schedules, doses, refills and badges come in as the old app showed them", async () => {
    const found = await findOldCapshug(phoneWith("everyday"), options());
    const plan = asServerSees(found);
    expect(ready(found).summary).toEqual({ medicines: 5, doses: 9, refills: 2, badges: 2 });
    expect(ready(found).report).toEqual({ adjusted: 1, leftBehind: 1 });
    expect(plan.medicines.map(({ name, status }) => [name, status])).toEqual([
      ["Losartana", "active"],
      ["Ibuprofeno", "active"],
      ["Insulina", "active"],
      ["Vitamina D", "paused"],
      ["Amoxicilina", "archived"],
    ]);
    expect(plan.timeZone).toBe("America/Sao_Paulo");

    const losartana = named(found, "Losartana");
    expect(losartana).toMatchObject({
      strength: "50 mg",
      form: "pill",
      color: "blue",
      stock: 28,
    });
    expect(losartana.schedules).toEqual([
      expect.objectContaining({
        kind: "times",
        every: 1,
        unit: "day",
        startsOn: "2026-10-01",
        times: [
          { time: "08:00", amount: 1 },
          { time: "20:00", amount: 1 },
        ],
      }),
    ]);
    expect(losartana.doses.map(({ status, scheduleId }) => [status, scheduleId !== null])).toEqual([
      ["taken", false],
      ["taken", true],
      ["skipped", true],
      ["taken", true],
    ]);
    expect(losartana.refills).toEqual([
      { quantity: 30, priceCents: 2490, currency: "BRL", occurredAt: "2026-10-01T11:00:00.000Z" },
    ]);

    expect(named(found, "Ibuprofeno").schedules).toEqual([
      expect.objectContaining({ kind: "as_needed" }),
    ]);
    expect(named(found, "Ibuprofeno").doses).toEqual([
      expect.objectContaining({ scheduleId: null, amount: 2, takenAt: "2026-10-05T15:00:00.000Z" }),
    ]);
    expect(named(found, "Ibuprofeno").color).toBe("red");
  });

  test("a schedule the person changed in 5.0.1 comes in as its latest version, with the earlier version's doses", async () => {
    const insulina = named(await findOldCapshug(phoneWith("everyday"), options()), "Insulina");
    expect(insulina.alert).toBe("critical");
    expect(insulina.schedules).toEqual([
      expect.objectContaining({
        kind: "interval",
        everyHours: 12,
        startsOn: "2026-10-10",
        first: { time: "07:00", amount: 12 },
      }),
    ]);
    const [schedule] = insulina.schedules;
    expect(
      insulina.doses.map(({ scheduleId, status }) => [scheduleId === schedule?.id, status]),
    ).toEqual([
      [true, "taken"],
      [true, "skipped"],
      [true, "taken"],
    ]);
  });

  test("a medicine whose schedules all ended keeps its taken doses as taken when needed, and drops the skipped ones", async () => {
    const amoxicilina = named(
      await findOldCapshug(phoneWith("everyday"), options()),
      "Amoxicilina",
    );
    expect(amoxicilina.schedules).toEqual([expect.objectContaining({ kind: "as_needed" })]);
    expect(amoxicilina.doses).toEqual([
      expect.objectContaining({ scheduleId: null, status: "taken" }),
    ]);
  });

  test("after-completion every two weeks, longer than a schedule can wait, repeats every two weeks instead", async () => {
    const vitamin = named(await findOldCapshug(phoneWith("everyday"), options()), "Vitamina D");
    expect(vitamin.schedules).toEqual([
      expect.objectContaining({
        kind: "times",
        every: 2,
        unit: "week",
        times: [{ time: "09:00", amount: 2 }],
      }),
    ]);
    expect(vitamin.pausedUntil).toBe("2027-01-01T03:00:00.000Z");
  });

  test("IMP-2: a phone that never moved past 5.0.0 reads without the columns 5.0.1 added", async () => {
    const found = await findOldCapshug(phoneWith("fiveZeroZero"), options());
    asServerSees(found);
    expect(ready(found).summary).toEqual({ medicines: 5, doses: 6, refills: 2, badges: 2 });
    expect(named(found, "Insulina").schedules).toEqual([
      expect.objectContaining({ kind: "interval", everyHours: 12 }),
    ]);
  });

  test("rows the server would refuse are cleaned, and what can't be is counted", async () => {
    const found = await findOldCapshug(phoneWith("untidy"), options());
    asServerSees(found);
    expect(ready(found).report).toEqual({ adjusted: 10, leftBehind: 5 });
    const [first, second] = ready(found).payload.medicines;
    expect(first).toMatchObject({
      name: "Unnamed medicine",
      form: "pill",
      status: "active",
      stock: 0,
    });
    expect(second?.name).toHaveLength(120);
    expect(second?.strength).toBeNull();
  });

  test("a weekly plan names its weekday, in the person's time zone, one schedule per old plan", async () => {
    const found = await findOldCapshug(phoneWith(weeklyPhone), options());
    const weekly = (startsOn: string, weekday: number, time: string, amount: number) => ({
      kind: "times",
      every: 1,
      unit: "week",
      weekdays: [weekday],
      startsOn,
      times: [{ time, amount }],
    });
    expect(named(found, "Vitamina D").schedules).toEqual([
      expect.objectContaining(weekly("2026-10-05", 1, "08:00", 1)),
    ]);
    expect(named(found, "Metotrexato").schedules).toEqual([
      expect.objectContaining(weekly("2026-10-05", 1, "07:00", 4)),
      expect.objectContaining(weekly("2026-10-08", 4, "07:00", 4)),
    ]);
    expect(named(found, "Ômega 3").schedules).toEqual([
      expect.objectContaining(weekly("2026-10-05", 1, "23:30", 1)),
    ]);
    asServerSees(found);
  });

  test("a long name is cut between characters, never through an emoji", async () => {
    const [unnamed, long] = untidyMedicines.medications;
    const emojiAtTheLimit = {
      ...oldCapshugPhones.untidy,
      files: {
        [oldCapshugDatabase]: {
          ...untidyMedicines,
          medications: [unnamed!, { ...long!, name: `${"x".repeat(119)}💊💊` }],
        },
      },
    };
    const found = await findOldCapshug(phoneWith(emojiAtTheLimit), options());
    expect(ready(found).payload.medicines[1]?.name).toBe("x".repeat(119));
  });

  test("people who skipped the move of their 4.x medicines get their 5.x medicines now, and the older ones later", async () => {
    expect(await findOldCapshug(phoneWith("skippedMove"), options())).toMatchObject({
      kind: "ready",
      olderLater: true,
      summary: { medicines: 5 },
    });
  });

  test("people who skipped the move and have no 5.x medicines yet wait", async () => {
    expect(await findOldCapshug(phoneWith(skippedMoveNothingYet), options())).toMatchObject({
      kind: "waiting",
      stores: "current-and-older",
      summary: null,
    });
  });

  test("offers the 5.x medicines now when 4.x medicines are still on the device and 5.x never moved them, as after a swiped-away move or a restore", async () => {
    expect(await findOldCapshug(phoneWith(capshug4StillOnDevice), options())).toMatchObject({
      kind: "ready",
      olderLater: true,
    });
  });

  test("people who updated from 4.x without ever opening 5.x are told their medicines are safe, with nothing counted", async () => {
    expect(await findOldCapshug(phoneWith("fourOnly"), options())).toMatchObject({
      kind: "waiting",
      stores: "current-and-older",
      summary: null,
    });
  });

  test("goes ahead when the 4.x store 5.x opened on its first run is empty", async () => {
    expect(await findOldCapshug(phoneWith(capshug4EmptyStore), options())).toMatchObject({
      kind: "ready",
      olderLater: false,
    });
  });

  test("a phone without the medication app has nothing to offer", async () => {
    expect(await findOldCapshug(phoneWith("none"), options())).toMatchObject({ kind: "none" });
  });

  test("says in fixed codes what the check found on each kind of phone", async () => {
    const checked = async (phone: OldCapshugPhone | OldAppFixture) =>
      (await findOldCapshug(phoneWith(phone), options())).checked;
    expect(await checked("none")).toEqual({
      result: "no_file",
      currentStore: "missing",
      olderStore: "none",
      stores: "not_read",
    });
    expect(await checked("fourOnly")).toEqual({
      result: "waiting",
      currentStore: "missing",
      olderStore: "has_data",
      stores: "not_read",
    });
    expect(await checked({ files: { [oldCapshugDatabase]: {} }, settings: {} })).toEqual({
      result: "empty",
      currentStore: "empty",
      olderStore: "none",
      stores: "current",
    });
    expect(await checked("everyday")).toEqual({
      result: "ready",
      currentStore: "has_data",
      olderStore: "none",
      stores: "current",
    });
    expect(await checked(capshug4StillOnDevice)).toEqual({
      result: "ready",
      currentStore: "has_data",
      olderStore: "has_data",
      stores: "current-and-older",
    });
    expect(await checked(skippedMoveNothingYet)).toEqual({
      result: "waiting",
      currentStore: "empty",
      olderStore: "none",
      stores: "current-and-older",
    });
    expect(await checked({ ...oldCapshugPhones.everyday, settings: null })).toEqual({
      result: "waiting",
      currentStore: "has_data",
      olderStore: "none",
      stores: "unknown",
    });
  });
});

test("the 5.0.0 fixture really lacks the 5.0.1 columns", () => {
  const plans = capshug500Schema.slice(
    capshug500Schema.indexOf('CREATE TABLE "schedule_plans"'),
    capshug500Schema.indexOf('CREATE TABLE "ingestions"'),
  );
  expect(plans).not.toMatch(/effective_from|ends_at|schedule_type/);
  expect(capshug500Schema).not.toContain("missed_doses_ignored_before");
  expect(
    Object.keys(oldCapshugPhones.fiveZeroZero.files[oldCapshugDatabase].schedule_plans[0]!),
  ).not.toContain("effective_from");
});
