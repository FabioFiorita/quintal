import { describe, expect, test } from "vitest";
import { importOnDevice } from "./device.ts";
import { foundOldData, importOffer } from "./offer.ts";

function memory() {
  const values = new Map<string, string>();
  return {
    values,
    storage: {
      getItem: async (key: string) => values.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: async (key: string) => {
        values.delete(key);
      },
    },
  };
}

describe("what the phone shows about the old data", () => {
  test("old data and no import yet: the offer opens after sign-in and Account keeps a row", () => {
    expect(importOffer({ found: "ready", imported: false, answer: null })).toEqual({
      opens: "offer",
      screen: "offer",
      row: "offer",
    });
  });

  test("after Not now the offer stops opening by itself, but Account still offers it", () => {
    expect(importOffer({ found: "ready", imported: false, answer: "not-now" })).toEqual({
      opens: null,
      screen: "offer",
      row: "offer",
    });
  });

  test("an account that already imported shows its receipt once on a phone with old data", () => {
    expect(importOffer({ found: "ready", imported: true, answer: null })).toEqual({
      opens: "receipt",
      screen: "receipt",
      row: "imported",
    });
    expect(importOffer({ found: "ready", imported: true, answer: "seen" }).opens).toBeNull();
    expect(importOffer({ found: "none", imported: true, answer: null })).toEqual({
      opens: null,
      screen: null,
      row: "imported",
    });
  });

  test("after Not now, bringing the lists in from Account doesn't reopen the import as the first screen", () => {
    expect(importOffer({ found: "ready", imported: true, answer: "not-now" })).toEqual({
      opens: null,
      screen: "receipt",
      row: "imported",
    });
  });

  test("old data that can't come in yet says so once and stays in Account", () => {
    expect(importOffer({ found: "waiting", imported: false, answer: null })).toEqual({
      opens: "waiting",
      screen: "waiting",
      row: "waiting",
    });
    expect(importOffer({ found: "waiting", imported: false, answer: "seen" }).opens).toBeNull();
  });

  test("no old data, or no answer yet from the phone or the server, opens the app as usual", () => {
    const nothing = { opens: null, screen: null, row: null };
    expect(importOffer({ found: "none", imported: false, answer: null })).toEqual(nothing);
    expect(importOffer({ found: "ready", imported: undefined, answer: null })).toEqual(nothing);
    expect(importOffer({ found: undefined, imported: false, answer: null })).toEqual(nothing);
    expect(importOffer({ found: "ready", imported: false, answer: undefined })).toEqual(nothing);
  });
});

describe("what this phone remembers about the import", () => {
  test("keeps each account's answer and clean-up apart", async () => {
    const { storage } = memory();
    const device = importOnDevice(storage, "tastik");
    await expect(device.answer("ana")).resolves.toBeNull();
    await device.remember("ana", "not-now");
    await device.markAfterImportRan("ana");
    await expect(device.answer("ana")).resolves.toBe("not-now");
    await expect(device.afterImportRan("ana")).resolves.toBe(true);
    await expect(device.answer("bo")).resolves.toBeNull();
    await expect(device.afterImportRan("bo")).resolves.toBe(false);
    await device.forget("bo");
    await expect(device.answer("ana")).resolves.toBe("not-now");
    await device.remember("ana", "seen");
    await expect(device.answer("ana")).resolves.toBe("seen");
    await expect(device.afterImportRan("ana")).resolves.toBe(true);
  });

  test("something unreadable saved under the key counts as no answer", async () => {
    const { storage, values } = memory();
    values.set("tastik.import.ana", "{oops");
    await expect(importOnDevice(storage, "tastik").answer("ana")).resolves.toBeNull();
  });
});

describe("what the old app's data offers", () => {
  const current = {
    payload: "payload",
    summary: "summary",
    report: { adjusted: 0, leftBehind: 0 },
  };

  test("current data is offered now, and says when older data comes later", () => {
    expect(foundOldData("current", { ...current, empty: false })).toMatchObject({
      kind: "ready",
      olderLater: false,
    });
    expect(foundOldData("current-and-older", { ...current, empty: false })).toMatchObject({
      kind: "ready",
      olderLater: true,
    });
  });

  test("with nothing current, older data waits and no data is nothing", () => {
    expect(foundOldData("current-and-older", { ...current, empty: true })).toMatchObject({
      kind: "waiting",
      stores: "current-and-older",
    });
    expect(foundOldData("current", { ...current, empty: true })).toEqual({ kind: "none" });
  });

  test("settings that can't be read wait rather than guess", () => {
    expect(foundOldData("unknown", { ...current, empty: false })).toMatchObject({
      kind: "waiting",
      stores: "unknown",
    });
  });
});
