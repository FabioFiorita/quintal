import { describe, expect, test } from "vitest";
import { canImportNow, oldStores } from "./stores.ts";

const flags = { moved: "has_migrated_legacy_data", offered: "has_seen_legacy_migration_prompt" };

describe("which of the old app's databases to read", () => {
  test("after the old app moved the older data, only the current database counts", () => {
    const stores = oldStores(
      { has_migrated_legacy_data: true, has_seen_legacy_migration_prompt: true },
      flags,
    );
    expect(stores).toBe("current");
    expect(canImportNow(stores)).toBe(true);
  });

  test("with no older data ever offered, the current database is everything", () => {
    expect(
      oldStores({ has_migrated_legacy_data: null, has_seen_legacy_migration_prompt: null }, flags),
    ).toBe("current");
  });

  test("an older database still on the device holds the import even when the old app never offered the move", () => {
    const unset = { has_migrated_legacy_data: null, has_seen_legacy_migration_prompt: null };
    expect(oldStores(unset, flags, true)).toBe("current-and-older");
    expect(oldStores({ ...unset, has_migrated_legacy_data: true }, flags, true)).toBe("current");
  });

  test("a skipped move leaves data in the older database, so the import waits for it", () => {
    const stores = oldStores(
      { has_migrated_legacy_data: false, has_seen_legacy_migration_prompt: 1 },
      flags,
    );
    expect(stores).toBe("current-and-older");
    expect(canImportNow(stores)).toBe(false);
  });

  test("settings that can't be read never count as unset flags", () => {
    expect(oldStores(null, flags)).toBe("unknown");
    expect(canImportNow("unknown")).toBe(false);
  });
});
