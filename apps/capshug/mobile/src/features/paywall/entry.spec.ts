import { describe, expect, test } from "vitest";
import { entry } from "./entry.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };

describe("where the phone app opens", () => {
  test("signed out, on sign in", () => {
    expect(
      entry({
        signedIn: false,
        subscription: undefined,
        medicineCount: undefined,
        onboarded: true,
      }),
    ).toEqual({ lapsed: false, newcomer: false, reads: false, firstScreen: "/sign-in" });
  });

  test("SUB-1: a brand-new account without a subscription sees onboarding once, then the paywall", () => {
    const first = { signedIn: true, subscription: lapsed, medicineCount: 0 };
    expect(entry({ ...first, onboarded: false })).toEqual({
      lapsed: true,
      newcomer: true,
      reads: false,
      firstScreen: "/onboarding",
    });
    expect(entry({ ...first, onboarded: true }).firstScreen).toBe("/subscribe");
  });

  test("SUB-12: a lapsed subscriber with medicines keeps reading Today", () => {
    expect(
      entry({ signedIn: true, subscription: lapsed, medicineCount: 3, onboarded: false }),
    ).toEqual({ lapsed: true, newcomer: false, reads: true, firstScreen: "/" });
  });

  test("a subscriber opens Today and never sees onboarding", () => {
    expect(
      entry({ signedIn: true, subscription: active, medicineCount: undefined, onboarded: false }),
    ).toEqual({ lapsed: false, newcomer: false, reads: true, firstScreen: "/" });
  });

  test("SUB-8: a failed or offline subscription check never opens the paywall", () => {
    expect(
      entry({ signedIn: true, subscription: undefined, medicineCount: 0, onboarded: false }),
    ).toEqual({ lapsed: false, newcomer: false, reads: true, firstScreen: "/" });
  });
});
