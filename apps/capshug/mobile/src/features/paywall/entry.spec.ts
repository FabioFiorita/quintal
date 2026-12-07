import { describe, expect, test } from "vitest";
import { entry } from "./entry.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };

describe("where the phone app opens", () => {
  test("an unconfirmed email opens on Check your email, before onboarding, the paywall or Today", () => {
    for (const facts of [
      { subscription: lapsed, medicineCount: 0, reachedAccount: false },
      { subscription: lapsed, medicineCount: 0, reachedAccount: true },
      { subscription: active, medicineCount: 3, reachedAccount: true },
      { subscription: undefined, medicineCount: undefined, reachedAccount: false },
    ]) {
      expect(entry({ signedIn: true, verified: false, ...facts })).toEqual({
        signsIn: false,
        confirmsEmail: true,
        ready: false,
        lapsed: false,
        newcomer: false,
        welcomes: false,
        reads: false,
        firstScreen: "/verify-email",
      });
    }
  });

  test("ONB-1: signed out, on the welcome, the first step of the first run", () => {
    expect(
      entry({
        signedIn: false,
        verified: false,
        subscription: undefined,
        medicineCount: undefined,
        reachedAccount: true,
      }),
    ).toEqual({
      signsIn: true,
      confirmsEmail: false,
      ready: false,
      lapsed: false,
      newcomer: false,
      welcomes: true,
      reads: false,
      firstScreen: "/onboarding",
    });
  });

  test("SUB-1: a brand-new account without a subscription picks the first run up only where this device left it at the account step, else opens the paywall", () => {
    const first = { signedIn: true, verified: true, subscription: lapsed, medicineCount: 0 };
    expect(entry({ ...first, reachedAccount: true })).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: true,
      newcomer: true,
      welcomes: true,
      reads: false,
      firstScreen: "/onboarding",
    });
    expect(entry({ ...first, reachedAccount: false }).firstScreen).toBe("/subscribe");
  });

  test("SUB-12: a lapsed subscriber with medicines keeps reading Today", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        medicineCount: 3,
        reachedAccount: true,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: true,
      newcomer: false,
      welcomes: false,
      reads: true,
      firstScreen: "/",
    });
  });

  test("a subscriber opens Today and never sees onboarding", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: active,
        medicineCount: undefined,
        reachedAccount: true,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
      welcomes: false,
      reads: true,
      firstScreen: "/",
    });
  });

  test("SUB-8: a failed or offline subscription check never opens the paywall", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: undefined,
        medicineCount: 0,
        reachedAccount: true,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
      welcomes: false,
      reads: true,
      firstScreen: "/",
    });
  });
});
