import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createPhoneOldAppData } from "./mobile.ts";
import { phoneContainer, testOldAppData, writeOldDatabase } from "./testing.ts";

const phone = vi.hoisted(() => ({
  os: "ios" as "ios" | "android",
  root: "",
  settings: null as Record<string, unknown> | null,
}));

vi.mock("expo-file-system", async () =>
  (await import("./testing.ts")).fileSystemOnDisk(() => phone.root),
);
vi.mock("expo-sqlite", async () => (await import("./testing.ts")).sqliteOnNode());
vi.mock("react-native", () => ({
  Platform: {
    get OS() {
      return phone.os;
    },
  },
  Settings: { get: (key: string) => phone.settings?.[key] },
}));

const containers: ReturnType<typeof phoneContainer>[] = [];
let made = 0;
const newId = () => `copy-${(made += 1)}`;

function iPhone(settings: Record<string, unknown> | null) {
  const container = phoneContainer();
  containers.push(container);
  phone.os = "ios";
  phone.root = container.root;
  phone.settings = settings === null ? null : { AppleLanguages: ["en-US"], ...settings };
  return container;
}

afterEach(() => {
  for (const container of containers.splice(0)) container.remove();
});

const lists = `
  CREATE TABLE "lists" (
    "id" TEXT PRIMARY KEY NOT NULL ON CONFLICT REPLACE DEFAULT (uuid()),
    "name" TEXT NOT NULL DEFAULT ''
  ) STRICT;
`;

describe("old app data on the iPhone", () => {
  testOldAppData(({ files, settings, unreadable }) => {
    const container = iPhone(settings);
    for (const file of files) {
      if (unreadable?.includes(file.name)) {
        mkdirSync(container.applicationSupport, { recursive: true });
        writeFileSync(join(container.applicationSupport, file.name), "not a database");
      } else {
        writeOldDatabase(container.applicationSupport, file).abandon();
      }
    }
    return createPhoneOldAppData({ newId });
  });

  test("reads rows the old app left only in its -wal, and leaves the old files exactly as they were", async () => {
    const container = iPhone({});
    writeOldDatabase(
      container.applicationSupport,
      {
        name: "SQLiteData.db",
        schema: lists,
        tables: { lists: [{ id: "a1", name: "Groceries" }] },
      },
      { functions: { uuid: () => "unused" } },
    ).abandon();
    const before = container.snapshot(container.applicationSupport);
    expect(Object.keys(before).sort()).toEqual([
      "SQLiteData.db",
      "SQLiteData.db-shm",
      "SQLiteData.db-wal",
    ]);

    const read = await createPhoneOldAppData({ newId }).read([
      { name: "SQLiteData.db", tables: { lists: ["id", "name"] } },
    ]);

    expect(read["SQLiteData.db"]?.lists).toEqual([{ id: "a1", name: "Groceries" }]);
    expect(container.snapshot(container.applicationSupport)).toEqual(before);
    expect(container.snapshot(container.cache)).toEqual({});
  });

  test("an Android phone has no old app, so it finds nothing and reads no settings", async () => {
    const container = iPhone({ has_migrated: true });
    writeOldDatabase(container.applicationSupport, {
      name: "SQLiteData.db",
      schema: lists,
      tables: { lists: [] },
    }).abandon();
    phone.os = "android";
    const data = createPhoneOldAppData({ newId });
    await expect(
      data.read([{ name: "SQLiteData.db", tables: { lists: ["id"] } }]),
    ).resolves.toEqual({
      "SQLiteData.db": null,
    });
    await expect(data.settings(["has_migrated"])).resolves.toBeNull();
  });
});
