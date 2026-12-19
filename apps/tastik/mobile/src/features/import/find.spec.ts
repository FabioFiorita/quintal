import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { OldAppData } from "@quintal/import/device";
import { createLocalOldAppData, type OldAppFixture } from "@quintal/import/device/local";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import { phoneContainer, writeOldDatabase } from "@quintal/import/device/testing";
import { normalizeV4Import, v4ImportPayloadSchema } from "@tastik/contracts";
import { afterEach, describe, expect, test, vi } from "vitest";
import appGroup from "../../../app-group.json" with { type: "json" };
import {
  findOldTastik,
  oldTastikDatabase,
  oldTastikSyncFile,
  type FoundOldTastik,
} from "./find.ts";
import { edgeTastikPhone, oldTastik3Store, oldTastikPhones } from "./fixtures.ts";
import {
  oldTastikFunctions,
  tastik3StoreSchema,
  tastik400Schema,
  tastik400SyncSchema,
} from "./testing.ts";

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

const schemas: Record<string, string> = {
  [oldTastikDatabase]: tastik400Schema,
  [oldTastikSyncFile]: tastik400SyncSchema,
  [oldTastik3Store]: tastik3StoreSchema,
};

let copies = 0;

function iPhoneWith(fixture: OldAppFixture): OldAppData {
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
    const database = { name, schema: schemas[name]!, tables };
    const folder =
      name === oldTastik3Store ? container.appGroup(appGroup.id) : container.applicationSupport;
    writeOldDatabase(folder, database, {
      functions: oldTastikFunctions,
    }).abandon();
  }
  return createPhoneOldAppData({ newId: () => `copy-${(copies += 1)}` });
}

const phones = {
  "the files Tastik 4.0.0 left on an iPhone": iPhoneWith,
  "a fixture": (fixture: OldAppFixture) => createLocalOldAppData(fixture).data,
};

const options = {
  now: new Date(Date.UTC(2026, 11, 7, 12)),
  untitled: { list: "Untitled list", item: "Untitled item" },
};

function ready(found: FoundOldTastik) {
  if (found.kind !== "ready")
    throw new Error(`Expected old lists ready to import, got ${found.kind}.`);
  return found;
}

function asServerSees(found: FoundOldTastik) {
  return normalizeV4Import(v4ImportPayloadSchema.parse(ready(found).payload));
}

describe.each(Object.entries(phones))("old Tastik lists read from %s", (_, phoneWith) => {
  test("brings every list the person owns, with each kind, tag, note, link, colour and icon, and a calculator's total", async () => {
    const found = ready(await findOldTastik(phoneWith(oldTastikPhones.everyday), options));
    expect(found.summary).toEqual({ lists: 6, items: 12, tags: 3, shared: 1 });
    expect(found.report).toEqual({ adjusted: 0, leftBehind: 0 });
    const { counts } = asServerSees(found);
    expect(counts).toEqual({ listsCount: 6, itemsCount: 12, tagsCount: 3, clampedStepperCount: 0 });

    const byName = new Map(found.payload.lists.map((list) => [list.name, list]));
    expect([...byName.keys()]).toEqual([
      "Welcome to Tastik",
      "Groceries",
      "Lisbon trip costs",
      "Kitchen redo",
      "Weekend",
      "Old ideas",
    ]);
    expect(byName.get("Groceries")).toMatchObject({
      kind: "stepper",
      icon: "cart",
      color: "green",
      tags: ["Dairy", "Fruit"],
      itemSort: { by: "created", ascending: true },
      createdAt: "2026-06-02T10:00:00.000Z",
      items: [
        { name: "Milk", kind: "stepper", count: 2, step: 1, done: false, tag: "Dairy" },
        { name: "Apples", kind: "stepper", count: 6, step: 2, done: true, tag: "Fruit" },
      ],
    });
    expect(byName.get("Lisbon trip costs")).toMatchObject({
      icon: "plane",
      color: "orange",
      showTotal: true,
      hideCheckboxes: true,
      items: [
        {
          name: "Hotel",
          amount: 420.5,
          notes: "Two nights",
          url: "https://example.com/booking",
        },
        { name: "Tram card", amount: 12 },
      ],
    });
    expect(byName.get("Kitchen redo")).toMatchObject({
      icon: "wrench",
      color: "violet",
      items: [
        { name: "Pick the colour", kind: "kanban", stage: "done", tag: "Paint" },
        { name: "Sand the doors", stage: "doing" },
        { name: "Order handles", stage: "todo" },
      ],
    });
    expect(byName.get("Weekend")).toMatchObject({
      kind: "multi",
      icon: "gift",
      color: "orange",
      showTotal: false,
      showCompleted: false,
      itemSort: { by: "name", ascending: false },
      items: [
        { name: "Laps", kind: "stepper", count: 3 },
        { name: "Cinema", kind: "calculator", amount: 24 },
        { name: "Bike ride", kind: "simple", done: true },
      ],
    });
    expect(byName.get("Old ideas")).toMatchObject({ icon: "list", color: "green", archived: true });
    expect(byName.get("Welcome to Tastik")).toMatchObject({ icon: "star", color: "blue" });
  });

  test("cleans every value the server would turn down, counts each change, and loses no row", async () => {
    const found = ready(await findOldTastik(phoneWith(oldTastikPhones.untidy), options));
    expect(found.report).toEqual({ adjusted: 12, leftBehind: 0 });
    expect(found.summary).toMatchObject({ lists: 3, items: 6, tags: 1 });
    expect(asServerSees(found).counts).toMatchObject({ itemsCount: 6, clampedStepperCount: 1 });

    const [blank, long, links] = found.payload.lists;
    expect(blank).toMatchObject({
      name: "Untitled list",
      tags: ["Snacks"],
      items: [
        { name: "Untitled item", count: -3, step: 1, tag: "Snacks" },
        { name: "Crackers", step: 1000, tag: null },
      ],
    });
    expect(long?.name).toHaveLength(120);
    expect(long).toMatchObject({ color: "stone", items: [{ amount: 1_000_000_000 }] });
    expect(links?.items).toMatchObject([
      { name: "FTP", url: null, notes: "ftp://files.example.com/a" },
      { name: "Typed", url: null },
      { name: "Odd", kind: "simple" },
    ]);
    expect(links?.items[1]?.notes).toHaveLength(10_000);
  });

  test("a step too small to keep comes in as the smallest step, and long text is cut between characters", async () => {
    const found = ready(await findOldTastik(phoneWith(edgeTastikPhone), options));
    expect(found.summary).toMatchObject({ lists: 2, items: 2, tags: 1 });
    expect(found.report).toEqual({ adjusted: 5, leftBehind: 0 });
    const [long, tiny] = v4ImportPayloadSchema.parse(found.payload).lists;
    expect(tiny?.items).toMatchObject([{ name: "Grams", step: 0.001 }]);
    const cut = [long?.name, long?.tags[0], long?.items[0]?.name, long?.items[0]?.notes];
    expect(cut.map((text) => text?.isWellFormed())).toEqual([true, true, true, true]);
    expect(cut.map((text) => text?.length)).toEqual([119, 119, 119, 9_999]);
  });

  test("only counts supported lists, including when earlier settings are unreadable", async () => {
    const expected = await findOldTastik(phoneWith(oldTastikPhones.everyday), options);
    for (const settings of [oldTastikPhones.mixed.settings, null]) {
      const phone = phoneWith({ ...oldTastikPhones.mixed, settings });
      expect(await findOldTastik(phone, options)).toEqual(expected);
    }
  });

  test("no supported lists means no offer, even with an empty v4 database", async () => {
    for (const files of [
      oldTastikPhones.unsupported.files,
      { ...oldTastikPhones.unsupported.files, [oldTastikDatabase]: {} },
    ]) {
      const phone = phoneWith({ files, settings: oldTastikPhones.mixed.settings });
      expect(await findOldTastik(phone, options)).toMatchObject({ kind: "none" });
    }
  });

  test("finds nothing on a phone without the old Tastik, or with no lists in it", async () => {
    await expect(findOldTastik(phoneWith(oldTastikPhones.none), options)).resolves.toMatchObject({
      kind: "none",
    });
    const empty = {
      files: { [oldTastikDatabase]: { lists: [], list_tags: [], items: [] } },
      settings: {},
    };
    await expect(findOldTastik(phoneWith(empty), options)).resolves.toMatchObject({
      kind: "none",
    });
  });

  test("says in fixed codes what the check found on each kind of phone", async () => {
    const checked = async (phone: OldAppFixture) =>
      (await findOldTastik(phoneWith(phone), options)).checked;
    expect(await checked(oldTastikPhones.none)).toEqual({
      result: "no_file",
      currentStore: "missing",
      olderStore: "none",
      stores: "not_read",
    });
    const empty = {
      files: { [oldTastikDatabase]: { lists: [], list_tags: [], items: [] } },
      settings: {},
    };
    expect(await checked(empty)).toEqual({
      result: "empty",
      currentStore: "empty",
      olderStore: "none",
      stores: "current",
    });
    expect(await checked(oldTastikPhones.everyday)).toEqual({
      result: "ready",
      currentStore: "has_data",
      olderStore: "none",
      stores: "current",
    });
  });

  test("with iCloud off there's no sync file, and every list is the person's own", async () => {
    const offline = {
      files: { [oldTastikDatabase]: oldTastikPhones.everyday.files[oldTastikDatabase] },
      settings: {},
    };
    const found = ready(await findOldTastik(phoneWith(offline), options));
    expect(found.summary).toMatchObject({ lists: 7, shared: 0 });
  });

  test("a sync file that can't be read stops the import instead of bringing in others' lists", async () => {
    const damaged = { ...oldTastikPhones.everyday, unreadable: [oldTastikSyncFile] };
    await expect(findOldTastik(phoneWith(damaged), options)).rejects.toThrow();
  });
});
