import { describe, expect, test } from "vitest";
import type { AiUsageStore } from "./domain.ts";

export function testAiUsageStore(name: string, setup: () => Promise<AiUsageStore>) {
  describe(name, () => {
    test("counts claims up to the limit and refuses the next one", async () => {
      const usage = await setup();
      expect(await usage.used("account-1", "2026-12")).toBe(0);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(false);
      expect(await usage.used("account-1", "2026-12")).toBe(2);
    });

    test("keeps each account and each month apart", async () => {
      const usage = await setup();
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(true);
      expect(await usage.claim("account-2", "2026-12", 1)).toBe(true);
      expect(await usage.claim("account-1", "2027-01", 1)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(false);
      expect(await usage.used("account-2", "2026-12")).toBe(1);
      expect(await usage.used("account-1", "2027-01")).toBe(1);
    });

    test("a raised limit lets the account claim again", async () => {
      const usage = await setup();
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(false);
      expect(await usage.claim("account-1", "2026-12", 2)).toBe(true);
      expect(await usage.used("account-1", "2026-12")).toBe(2);
    });

    test("a release gives one claim back and never goes below zero", async () => {
      const usage = await setup();
      await usage.release("account-1", "2026-12");
      expect(await usage.used("account-1", "2026-12")).toBe(0);
      await usage.claim("account-1", "2026-12", 1);
      await usage.release("account-1", "2026-12");
      await usage.release("account-1", "2026-12");
      expect(await usage.used("account-1", "2026-12")).toBe(0);
      expect(await usage.claim("account-1", "2026-12", 1)).toBe(true);
    });

    test("several requests are claimed together or not at all", async () => {
      const usage = await setup();
      expect(await usage.claim("account-1", "2026-12", 5, 6)).toBe(false);
      expect(await usage.claim("account-1", "2026-12", 5, 3)).toBe(true);
      expect(await usage.claim("account-1", "2026-12", 5, 3)).toBe(false);
      expect(await usage.used("account-1", "2026-12")).toBe(3);
      expect(await usage.claim("account-1", "2026-12", 5, 2)).toBe(true);
      expect(await usage.used("account-1", "2026-12")).toBe(5);
    });

    test("claims made at the same time never pass the limit", async () => {
      const usage = await setup();
      const claims = await Promise.all(
        Array.from({ length: 8 }, () => usage.claim("account-1", "2026-12", 3)),
      );
      expect(claims.filter(Boolean)).toHaveLength(3);
      expect(await usage.used("account-1", "2026-12")).toBe(3);
    });
  });
}
