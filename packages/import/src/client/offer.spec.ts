import { describe, expect, test } from "vitest";
import type { ImportEvent } from "../contracts/events.ts";
import { importCheckedEvent, importOnDevice, recordCheckOnce } from "./device.ts";
import { foundOldData, importOffer, noOldDatabase } from "./offer.ts";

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

const now = new Date("2026-12-08T12:00:00.000Z");
const importedNow = "2026-12-08T09:00:00.000Z";
const firstOpenedAt = importedNow;

describe("what the phone shows about the old data", () => {
  test("old data and no import yet: the offer opens after sign-in and Account keeps a row", () => {
    expect(
      importOffer({ firstOpenedAt, found: "ready", importedAt: null, answer: null, now }),
    ).toEqual({
      opens: "offer",
      screen: "offer",
      row: "offer",
    });
  });

  test("after Not now the offer stops opening by itself, but Account still offers it", () => {
    expect(
      importOffer({ firstOpenedAt, found: "ready", importedAt: null, answer: "not-now", now }),
    ).toEqual({
      opens: null,
      screen: "offer",
      row: "offer",
    });
  });

  test("an account that already imported shows its receipt once on a phone with old data", () => {
    expect(
      importOffer({ firstOpenedAt, found: "ready", importedAt: importedNow, answer: null, now }),
    ).toEqual({
      opens: "receipt",
      screen: "receipt",
      row: "imported",
    });
    expect(
      importOffer({ firstOpenedAt, found: "ready", importedAt: importedNow, answer: "seen", now })
        .opens,
    ).toBeNull();
    expect(
      importOffer({ firstOpenedAt, found: "none", importedAt: importedNow, answer: null, now }),
    ).toEqual({
      opens: null,
      screen: null,
      row: "imported",
    });
  });

  test("after Not now, bringing the lists in from Account doesn't reopen the import as the first screen", () => {
    expect(
      importOffer({
        firstOpenedAt,
        found: "ready",
        importedAt: importedNow,
        answer: "not-now",
        now,
      }),
    ).toEqual({
      opens: null,
      screen: "receipt",
      row: "imported",
    });
  });

  test("old data that can't come in yet says so once and stays in Account", () => {
    expect(
      importOffer({ firstOpenedAt, found: "waiting", importedAt: null, answer: null, now }),
    ).toEqual({
      opens: "waiting",
      screen: "waiting",
      row: "waiting",
    });
    expect(
      importOffer({ firstOpenedAt, found: "waiting", importedAt: null, answer: "seen", now }).opens,
    ).toBeNull();
  });

  test("no old data, or no answer yet from the phone or the server, opens the app as usual", () => {
    const nothing = { opens: null, screen: null, row: null };
    expect(
      importOffer({ firstOpenedAt, found: "none", importedAt: null, answer: null, now }),
    ).toEqual(nothing);
    expect(
      importOffer({ firstOpenedAt, found: "ready", importedAt: undefined, answer: null, now }),
    ).toEqual(nothing);
    expect(
      importOffer({ firstOpenedAt, found: undefined, importedAt: null, answer: null, now }),
    ).toEqual(nothing);
    expect(
      importOffer({ firstOpenedAt, found: "ready", importedAt: null, answer: undefined, now }),
    ).toEqual(nothing);
  });
});

describe("how long Settings keeps the brought-in row", () => {
  const imported = (importedAt: string, at: string) =>
    importOffer({ firstOpenedAt, found: "none", importedAt, answer: "seen", now: new Date(at) })
      .row;

  test("shows the row for 30 days after the import, then hides it", () => {
    const importedAt = "2026-11-08T12:00:00.000Z";
    expect(imported(importedAt, "2026-11-08T12:00:00.000Z")).toBe("imported");
    expect(imported(importedAt, "2026-12-08T11:59:59.999Z")).toBe("imported");
    expect(imported(importedAt, "2026-12-08T12:00:00.000Z")).toBeNull();
    expect(imported(importedAt, "2027-03-01T00:00:00.000Z")).toBeNull();
  });

  test("reads the server's date with or without milliseconds or an offset", () => {
    expect(imported("2026-11-08T12:00:00Z", "2026-12-08T11:59:00.000Z")).toBe("imported");
    expect(imported("2026-11-08T09:00:00-03:00", "2026-12-08T12:00:00.000Z")).toBeNull();
  });

  test("still opens the receipt once on a phone with old data after the row is gone", () => {
    expect(
      importOffer({
        firstOpenedAt,
        found: "ready",
        importedAt: "2026-10-01T12:00:00.000Z",
        answer: null,
        now,
      }),
    ).toEqual({ opens: "receipt", screen: "receipt", row: null });
  });
});

describe("how long Settings keeps offering to bring the old data in", () => {
  const firstOpenedAt = "2026-11-08T12:00:00.000Z";
  const offered = (found: "ready" | "waiting", answer: "not-now" | null, at: string) =>
    importOffer({ found, importedAt: null, answer, firstOpenedAt, now: new Date(at) });

  test("shows the row for 30 days after this phone first opened the new version, then hides it", () => {
    expect(offered("ready", "not-now", "2026-12-08T11:59:59.999Z").row).toBe("offer");
    expect(offered("waiting", "not-now", "2026-12-08T11:59:59.999Z").row).toBe("waiting");
    expect(offered("ready", "not-now", "2026-12-08T12:00:00.000Z").row).toBeNull();
    expect(offered("waiting", "not-now", "2027-03-01T00:00:00.000Z").row).toBeNull();
  });

  test("the first run still offers the import after the row is gone", () => {
    expect(offered("ready", null, "2027-03-01T00:00:00.000Z")).toEqual({
      opens: "offer",
      screen: "offer",
      row: null,
    });
  });

  test("waits for the first-open date before showing anything", () => {
    expect(
      importOffer({
        found: "ready",
        importedAt: null,
        answer: null,
        firstOpenedAt: undefined,
        now,
      }),
    ).toEqual({ opens: null, screen: null, row: null });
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

  test("keeps the first time this phone opened the new version, once for every account", async () => {
    const { storage } = memory();
    const device = importOnDevice(storage, "tastik");
    await expect(device.firstOpened(new Date("2026-12-08T12:00:00.000Z"))).resolves.toBe(
      "2026-12-08T12:00:00.000Z",
    );
    await expect(device.firstOpened(new Date("2027-01-20T08:00:00.000Z"))).resolves.toBe(
      "2026-12-08T12:00:00.000Z",
    );
    await device.forget("ana");
    await expect(device.firstOpened(new Date("2027-02-01T08:00:00.000Z"))).resolves.toBe(
      "2026-12-08T12:00:00.000Z",
    );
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
    olderStoreHasData: false,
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
      summary: null,
    });
    expect(foundOldData("current", { ...current, empty: true })).toEqual({
      kind: "none",
      checked: { result: "empty", currentStore: "empty", olderStore: "none", stores: "current" },
    });
  });

  test("settings that can't be read wait rather than guess", () => {
    expect(foundOldData("unknown", { ...current, empty: false })).toMatchObject({
      kind: "waiting",
      stores: "unknown",
    });
  });
});

describe("what the check for old data found, in fixed codes", () => {
  const current = {
    payload: "payload",
    summary: "summary",
    report: { adjusted: 0, leftBehind: 0 },
  };

  test("no old database is nothing, unless the older store has data, which waits", () => {
    expect(noOldDatabase(false)).toEqual({
      kind: "none",
      checked: {
        result: "no_file",
        currentStore: "missing",
        olderStore: "none",
        stores: "not_read",
      },
    });
    expect(noOldDatabase(true)).toEqual({
      kind: "waiting",
      stores: "current-and-older",
      summary: null,
      checked: {
        result: "waiting",
        currentStore: "missing",
        olderStore: "has_data",
        stores: "not_read",
      },
    });
  });

  test("ready and waiting say what each store held and what the old app's flags said", () => {
    expect(
      foundOldData("current-and-older", { ...current, empty: false, olderStoreHasData: true })
        .checked,
    ).toEqual({
      result: "ready",
      currentStore: "has_data",
      olderStore: "has_data",
      stores: "current-and-older",
    });
    expect(
      foundOldData("unknown", { ...current, empty: true, olderStoreHasData: false }).checked,
    ).toEqual({ result: "waiting", currentStore: "empty", olderStore: "none", stores: "unknown" });
  });
});

describe("the check for old data, reported once per account on the phone", () => {
  test("is sent the first time the check finishes for an account, and never again on that phone", async () => {
    const device = importOnDevice(memory().storage, "app");
    const sent: ImportEvent[] = [];
    const record = (event: ImportEvent) => void sent.push(event);
    const checked = noOldDatabase(false).checked;
    expect(await recordCheckOnce({ device, accountId: "ana", checked, record })).toBe(true);
    expect(await recordCheckOnce({ device, accountId: "ana", checked, record })).toBe(false);
    expect(await recordCheckOnce({ device, accountId: "bia", checked: "failed", record })).toBe(
      true,
    );
    expect(sent).toEqual([
      {
        event: "import_checked",
        properties: {
          result: "no_file",
          current_store: "missing",
          older_store: "none",
          stores: "not_read",
        },
      },
      {
        event: "import_checked",
        properties: {
          result: "failed",
          current_store: "unknown",
          older_store: "unknown",
          stores: "not_read",
        },
      },
    ]);
  });

  test("names each finding with the event's codes", () => {
    expect(
      importCheckedEvent({
        result: "waiting",
        currentStore: "has_data",
        olderStore: "has_data",
        stores: "current-and-older",
      }).properties,
    ).toEqual({
      result: "waiting",
      current_store: "has_data",
      older_store: "has_data",
      stores: "current_and_older",
    });
  });
});
