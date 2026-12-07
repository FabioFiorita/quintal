import type { OldAppFixture } from "@quintal/import/device/local";
import type { OldRow } from "@quintal/import/device";
import { oldTastik3Store, oldTastikDatabase, oldTastikFlags, oldTastikSyncFile } from "./find.ts";

const june = (day: number, hour = 10) => Date.UTC(2026, 5, day, hour);

const id = (n: number) => `5a9e7b6c-0000-4000-a000-${String(n).padStart(12, "0")}`;

function list(n: number, fields: Partial<Record<string, OldRow[string]>>): OldRow {
  return {
    id: id(n),
    name: "",
    icon: null,
    color: null,
    type: "simple",
    status: "active",
    sort_by: "created_at",
    sort_ascending: 1,
    show_completed: 1,
    hide_checkbox: 0,
    show_total: 0,
    updated_at: june(n),
    created_at: june(n),
    ...fields,
  } as OldRow;
}

function item(n: number, list: number, fields: Partial<Record<string, OldRow[string]>>): OldRow {
  return {
    id: id(1000 + n),
    list_id: id(list),
    name: "",
    type: null,
    completed: 0,
    value: 0,
    step: 1,
    status: null,
    tag_id: null,
    notes: null,
    url: null,
    updated_at: june(list, 11) + n,
    created_at: june(list, 11) + n,
    ...fields,
  } as OldRow;
}

const tag = (n: number, list: number, name: string): OldRow => ({
  id: id(2000 + n),
  list_id: id(list),
  name,
});

export const everydayLists = {
  lists: [
    list(1, { name: "Welcome to Tastik", icon: "sparkles", color: 0x007affff }),
    list(2, { name: "Groceries", icon: "basket", color: 0x34c759ff, type: "stepper" }),
    list(3, {
      name: "Lisbon trip costs",
      icon: "airplane",
      color: 0xff9500ff,
      type: "calculator",
      show_total: 1,
      hide_checkbox: 1,
    }),
    list(4, { name: "Kitchen redo", icon: "hammer", color: 0xaf52deff, type: "kanban" }),
    list(5, {
      name: "Weekend",
      icon: "party.popper",
      color: 0xc2410cff,
      type: "multi",
      sort_by: "name",
      sort_ascending: 0,
      show_completed: 0,
    }),
    list(6, { name: "Old ideas", status: "archived" }),
    list(7, { name: "Ana's packing list", icon: "suitcase", color: 0xff2d55ff }),
  ],
  list_tags: [tag(1, 2, "Dairy"), tag(2, 2, "Fruit"), tag(3, 4, "Paint")],
  items: [
    item(1, 1, { name: "Tap an item to check it off", completed: 1 }),
    item(2, 2, { name: "Milk", value: 2, tag_id: id(2001) }),
    item(3, 2, { name: "Apples", value: 6, step: 2, tag_id: id(2002), completed: 1 }),
    item(4, 3, {
      name: "Hotel",
      value: 420.5,
      notes: "Two nights",
      url: "https://example.com/booking",
    }),
    item(5, 3, { name: "Tram card", value: 12 }),
    item(6, 4, { name: "Pick the colour", status: "done", tag_id: id(2003) }),
    item(7, 4, { name: "Sand the doors", status: "in_progress" }),
    item(8, 4, { name: "Order handles", status: "todo" }),
    item(9, 5, { name: "Bike ride", type: "simple", completed: 1 }),
    item(10, 5, { name: "Cinema", type: "calculator", value: 24 }),
    item(11, 5, { name: "Laps", type: "stepper", value: 3 }),
    item(12, 6, { name: "A podcast about lists" }),
    item(13, 7, { name: "Sunscreen" }),
  ],
};

export const everydaySync = {
  sqlitedata_icloud_metadata: [
    ...everydayLists.lists.slice(0, 6).map((row) => ({
      recordType: "lists",
      recordPrimaryKey: row.id!,
      ownerName: "__defaultOwner__",
    })),
    { recordType: "lists", recordPrimaryKey: id(7), ownerName: "_9c1b2a" },
  ],
};

export const untidyLists = {
  lists: [
    list(21, { name: "   ", type: "stepper" }),
    list(22, { name: "x".repeat(150), type: "calculator", color: 0x00000000 }),
    list(23, { name: "Links", type: "multi" }),
  ],
  list_tags: [tag(21, 21, "Snacks"), tag(22, 21, "SNACKS"), tag(23, 21, "  ")],
  items: [
    item(21, 21, { name: "", value: -3, step: 0, tag_id: id(2022) }),
    item(22, 21, { name: "Crackers", value: 2, step: 5000, tag_id: id(9999) }),
    item(23, 22, { name: "Car", value: 2_000_000_000 }),
    item(24, 23, { name: "FTP", url: "ftp://files.example.com/a" }),
    item(25, 23, { name: "Typed", url: "not a link", notes: "n".repeat(10_050) }),
    item(26, 23, { name: "Odd", type: "checklist" }),
  ],
};

export const edgeLists = {
  lists: [
    list(31, { name: `${"a".repeat(119)}😀`, type: "stepper" }),
    list(32, { name: "Tiny steps", type: "stepper" }),
  ],
  list_tags: [tag(31, 31, `${"t".repeat(119)}🍎`)],
  items: [
    item(31, 31, {
      name: `${"i".repeat(119)}🎉`,
      tag_id: id(2031),
      notes: `${"n".repeat(9_999)}📝`,
    }),
    item(32, 32, { name: "Grams", value: 1, step: 0.0004 }),
  ],
};

const settled = { [oldTastikFlags.moved]: true, [oldTastikFlags.offered]: true };

export const oldTastikPhones = {
  everyday: {
    files: { [oldTastikDatabase]: everydayLists, [oldTastikSyncFile]: everydaySync },
    settings: settled,
  },
  untidy: { files: { [oldTastikDatabase]: untidyLists }, settings: settled },
  skippedMove: {
    files: { [oldTastikDatabase]: everydayLists, [oldTastikSyncFile]: everydaySync },
    settings: { [oldTastikFlags.moved]: false, [oldTastikFlags.offered]: true },
  },
  none: { files: {}, settings: {} },
} satisfies Record<string, OldAppFixture>;

export type OldTastikPhone = keyof typeof oldTastikPhones;

export const edgeTastikPhone: OldAppFixture = {
  files: { [oldTastikDatabase]: edgeLists },
  settings: settled,
};

export const tastik3StillOnDevice: OldAppFixture = {
  files: {
    [oldTastikDatabase]: everydayLists,
    [oldTastikSyncFile]: everydaySync,
    [oldTastik3Store]: { ZTASK: [{ Z_PK: 1, ZTITLE: "Groceries" }] },
  },
  settings: { [oldTastikFlags.moved]: false },
};

export const tastik3EmptyStore: OldAppFixture = {
  ...tastik3StillOnDevice,
  files: { ...tastik3StillOnDevice.files, [oldTastik3Store]: {} },
};

export const skippedMoveNothingYet: OldAppFixture = {
  ...oldTastikPhones.skippedMove,
  files: { [oldTastikDatabase]: {} },
};
