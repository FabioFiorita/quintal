import { describe, expect, test } from "vitest";
import { entry } from "./entry.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };

describe("where the phone app opens", () => {
  test("an unconfirmed email opens on Check your email, before onboarding, the paywall or Today", () => {
    for (const facts of [
      { subscription: lapsed, medicineCount: 0, onboarded: false },
      { subscription: lapsed, medicineCount: 0, onboarded: true },
      { subscription: active, medicineCount: 3, onboarded: true },
      { subscription: undefined, medicineCount: undefined, onboarded: false },
    ]) {
      expect(entry({ signedIn: true, verified: false, ...facts })).toEqual({
        confirmsEmail: true,
        ready: false,
        lapsed: false,
        newcomer: false,
        reads: false,
        firstScreen: "/verify-email",
      });
    }
  });

  test("signed out, on sign in", () => {
    expect(
      entry({
        signedIn: false,
        verified: false,
        subscription: undefined,
        medicineCount: undefined,
        onboarded: true,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: false,
      lapsed: false,
      newcomer: false,
      reads: false,
      firstScreen: "/sign-in",
    });
  });

  test("SUB-1: a brand-new account without a subscription sees onboarding once, then the paywall", () => {
    const first = { signedIn: true, verified: true, subscription: lapsed, medicineCount: 0 };
    expect(entry({ ...first, onboarded: false })).toEqual({
      confirmsEmail: false,
      ready: true,
      lapsed: true,
      newcomer: true,
      reads: false,
      firstScreen: "/onboarding",
    });
    expect(entry({ ...first, onboarded: true }).firstScreen).toBe("/subscribe");
  });

  test("SUB-12: a lapsed subscriber with medicines keeps reading Today", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        medicineCount: 3,
        onboarded: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      lapsed: true,
      newcomer: false,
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
        onboarded: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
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
        onboarded: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
      reads: true,
      firstScreen: "/",
    });
  });
});
