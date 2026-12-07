import { describe, expect, test } from "vitest";
import { createDevelopmentOldAppData, createLocalOldAppData, fromThisPhone } from "./local.ts";
import type { OldAppData } from "./old-app-data.ts";
import { testOldAppData } from "./testing.ts";

describe("old app data from a fixture", () => {
  testOldAppData(({ files, settings, unreadable }) => {
    const fixture = {
      files: Object.fromEntries(files.map(({ name, tables }) => [name, tables])),
      settings,
      unreadable,
    };
    return createLocalOldAppData(fixture).data;
  });
});

describe("old app data in a development build", () => {
  const phone: OldAppData = {
    read: async () => ({ "Old.db": { lists: [{ name: "From the phone" }] } }),
    settings: async () => ({ moved: true }),
  };
  const fixtures = {
    packed: {
      files: { "Old.db": { lists: [{ name: "From a fixture" }] } },
      settings: { moved: false },
    },
  };
  const files = [{ name: "Old.db", tables: { lists: ["name"] } }];
  function memory(saved: Record<string, string> = {}) {
    const values = new Map(Object.entries(saved));
    return {
      values,
      storage: {
        getItem: async (key: string) => values.get(key) ?? null,
        setItem: async (key: string, value: string) => {
          values.set(key, value);
        },
      },
    };
  }

  test("reads the phone's own files until a fixture is picked, and keeps the pick for the next launch", async () => {
    const { storage, values } = memory();
    const first = createDevelopmentOldAppData({ phone, fixtures, storage, key: "old-app" });
    await expect(first.choice()).resolves.toBe(fromThisPhone);
    await expect(first.data.read(files)).resolves.toEqual(await phone.read(files));

    await first.choose("packed");
    await expect(first.data.read(files)).resolves.toEqual(fixtures.packed.files);
    await expect(first.data.settings(["moved"])).resolves.toEqual({ moved: false });

    const next = createDevelopmentOldAppData({ phone, fixtures, storage, key: "old-app" });
    await expect(next.choice()).resolves.toBe("packed");
    expect(values.get("old-app")).toBe("packed");
  });

  test("a saved pick the build no longer has falls back to the phone's own files", async () => {
    const { storage } = memory({ "old-app": "gone" });
    const development = createDevelopmentOldAppData({ phone, fixtures, storage, key: "old-app" });
    await expect(development.choice()).resolves.toBe(fromThisPhone);
  });
});
