import { describe, expect, test } from "vitest";
import type { PlanPeriod, Store } from "../contracts/codes.pure.ts";
import { inFreeTrial, subscriptionManagement, type RevenueCat } from "./domain.ts";

export interface RevenueCatSetup {
  revenueCat: RevenueCat;
  subscribe: (
    accountId: string,
    expiresAt: string | null,
    store?: Store,
    trialing?: boolean,
    plan?: PlanPeriod,
  ) => void;
  stopRenewing: (accountId: string) => void;
  end: (accountId: string) => void;
  breakDown: () => void;
}

const nextYear = "2027-12-03T05:23:42.069Z";

export function testRevenueCat(name: string, setup: () => RevenueCatSetup) {
  describe(name, () => {
    test("an account RevenueCat has never seen has no subscription", async () => {
      const { revenueCat } = setup();
      expect(await subscriptionManagement(revenueCat, "never-seen")).toEqual({
        store: null,
        renews: false,
        url: null,
        plan: null,
        trial: false,
      });
      expect(await revenueCat.entitlement("never-seen")).toEqual({
        active: false,
        expiresAt: null,
      });
      expect(await revenueCat.subscriptions("never-seen")).toEqual([]);
    });

    test("a subscription is active until its period ends", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("account-1", nextYear);
      expect(await revenueCat.entitlement("account-1")).toEqual({
        active: true,
        expiresAt: nextYear,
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

    test("an App Store subscription is managed in the App Store", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("account-1", nextYear, "app_store");
      expect(await revenueCat.subscriptions("account-1")).toMatchObject([
        { store: "app_store", givesAccess: true, renews: true },
      ]);
      expect(await subscriptionManagement(revenueCat, "account-1")).toEqual({
        store: "app_store",
        renews: true,
        url: "https://apps.apple.com/account/subscriptions",
        plan: "yearly",
        trial: false,
      });
    });

    test("a web subscription opens RevenueCat's portal and can stop renewing", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("account-1", nextYear, "web");
      const [web] = await revenueCat.subscriptions("account-1");
      expect(web).toMatchObject({ store: "web", givesAccess: true, renews: true });
      expect(await subscriptionManagement(revenueCat, "account-1")).toMatchObject({
        store: "web",
        renews: true,
        url: expect.stringMatching(/^https:\/\//),
      });
      await revenueCat.cancel(web?.id ?? "");
      expect(await revenueCat.subscriptions("account-1")).toMatchObject([
        { store: "web", givesAccess: true, renews: false },
      ]);
    });

    test("a subscription in its free trial says so, and a paid one doesn't", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("trying", nextYear, "app_store", true);
      subscribe("paying", nextYear, "app_store");
      expect(await revenueCat.subscriptions("trying")).toMatchObject([{ trialing: true }]);
      expect(await inFreeTrial(revenueCat, "trying")).toBe(true);
      expect(await inFreeTrial(revenueCat, "paying")).toBe(false);
      expect(await inFreeTrial(revenueCat, "never-seen")).toBe(false);
    });

    test("a free trial says when it ends, and stops renewing when it's cancelled", async () => {
      const { revenueCat, subscribe, stopRenewing } = setup();
      subscribe("trying", nextYear, "app_store", true);
      expect(await revenueCat.subscriptions("trying")).toMatchObject([
        { trialing: true, renews: true, givesAccess: true, periodEndsAt: nextYear },
      ]);
      stopRenewing("trying");
      expect(await revenueCat.subscriptions("trying")).toMatchObject([
        { trialing: true, renews: false, givesAccess: true, periodEndsAt: nextYear },
      ]);
    });

    test("a subscription that ended gives no access and is no longer a trial", async () => {
      const { revenueCat, subscribe, end } = setup();
      subscribe("gone", nextYear, "web", true);
      end("gone");
      expect(await revenueCat.subscriptions("gone")).toMatchObject([
        { trialing: false, renews: false, givesAccess: false },
      ]);
      expect(await revenueCat.entitlement("gone")).toEqual({ active: false, expiresAt: null });
    });

    test("SET-1: says whether the plan is yearly or monthly, on the App Store and on the web", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("phone-yearly", nextYear, "app_store", false, "yearly");
      subscribe("phone-monthly", nextYear, "app_store", false, "monthly");
      subscribe("web-monthly", nextYear, "web", false, "monthly");
      for (const [account, plan] of [
        ["phone-yearly", "yearly"],
        ["phone-monthly", "monthly"],
        ["web-monthly", "monthly"],
      ] as const) {
        expect(await subscriptionManagement(revenueCat, account)).toMatchObject({ plan });
      }
    });

    test("SET-1: a yearly plan in its free trial says both", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("trying", nextYear, "app_store", true, "yearly");
      expect(await subscriptionManagement(revenueCat, "trying")).toMatchObject({
        plan: "yearly",
        trial: true,
        renews: true,
      });
    });

    test("a purchase that never ends has no plan", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("for-good", null);
      expect(await subscriptionManagement(revenueCat, "for-good")).toMatchObject({ plan: null });
    });

    test("deleting a customer forgets their purchases, and an unknown one is already gone", async () => {
      const { revenueCat, subscribe } = setup();
      subscribe("account-1", nextYear, "web");
      await revenueCat.deleteCustomer("account-1");
      expect(await revenueCat.entitlement("account-1")).toEqual({
        active: false,
        expiresAt: null,
      });
      expect(await revenueCat.subscriptions("account-1")).toEqual([]);
      await revenueCat.deleteCustomer("never-seen");
    });

    test("an outage is a failed check, never a missing subscription", async () => {
      const { revenueCat, subscribe, breakDown } = setup();
      subscribe("account-1", null);
      breakDown();
      for (const call of [
        () => revenueCat.entitlement("account-1"),
        () => revenueCat.subscriptions("account-1"),
        () => revenueCat.deleteCustomer("account-1"),
      ]) {
        await expect(call()).rejects.toMatchObject({ code: "subscription_check_failed" });
      }
    });
  });
}
