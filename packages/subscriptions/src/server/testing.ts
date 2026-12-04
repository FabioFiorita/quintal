import { describe, expect, test } from "vitest";
import type { RevenueCat } from "./domain.ts";

export interface RevenueCatSetup {
  revenueCat: RevenueCat;
  subscribe: (accountId: string, expiresAt: string | null) => void;
  breakDown: () => void;
}

export function testRevenueCat(name: string, setup: () => RevenueCatSetup) {
  describe(name, () => {
    test("an account RevenueCat has never seen has no subscription", async () => {
      const { revenueCat } = setup();
      expect(await revenueCat.entitlement("never-seen")).toEqual({
        active: false,
        expiresAt: null,
      });
    });

    test("a subscription is active until its period ends", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("account-1", "2026-12-03T05:23:42.069Z");
      expect(await revenueCat.entitlement("account-1")).toEqual({
        active: true,
        expiresAt: "2026-12-03T05:23:42.069Z",
      });
    });

    test("a lifetime purchase is active with no end", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("account-1", null);
      expect(await revenueCat.entitlement("account-1")).toEqual({
        active: true,
        expiresAt: null,
      });
    });

    test("an outage is a failed check, never a missing subscription", async () => {
      const { revenueCat, subscribe, breakDown } = setup();
      subscribe("account-1", null);
      breakDown();
      await expect(revenueCat.entitlement("account-1")).rejects.toMatchObject({
        code: "subscription_check_failed",
      });
    });
  });
}
