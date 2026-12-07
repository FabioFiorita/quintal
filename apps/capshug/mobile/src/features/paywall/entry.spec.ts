import { describe, expect, test } from "vitest";
import { entry } from "./entry.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };

describe("where the phone app opens", () => {
  test("an unconfirmed email opens on Check your email, before onboarding, the paywall or Today", () => {
    for (const facts of [
      { subscription: lapsed, medicineCount: 0, onboarded: false, importing: true },
      { subscription: lapsed, medicineCount: 0, onboarded: true },
      { subscription: active, medicineCount: 3, onboarded: true },
      { subscription: undefined, medicineCount: undefined, onboarded: false },
    ]) {
      expect(entry({ signedIn: true, verified: false, importing: false, ...facts })).toEqual({
        confirmsEmail: true,
        ready: false,
        imports: false,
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
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: false,
      imports: false,
      lapsed: false,
      newcomer: false,
      reads: false,
      firstScreen: "/sign-in",
    });
  });

  test("SUB-1: a brand-new account without a subscription sees onboarding once, then the paywall", () => {
    const first = { signedIn: true, verified: true, subscription: lapsed, medicineCount: 0 };
    expect(entry({ ...first, onboarded: false, importing: false })).toEqual({
      confirmsEmail: false,
      ready: true,
      imports: false,
      lapsed: true,
      newcomer: true,
      reads: false,
      firstScreen: "/onboarding",
    });
    expect(entry({ ...first, onboarded: true, importing: false }).firstScreen).toBe("/subscribe");
  });

  test("SUB-12: a lapsed subscriber with medicines keeps reading Today", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        medicineCount: 3,
        onboarded: false,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      imports: false,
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
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      imports: false,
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
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      imports: false,
      lapsed: false,
      newcomer: false,
      reads: true,
      firstScreen: "/",
    });
  });

  test("IMP-1: an account with old medicines on this phone opens on the import, before onboarding or the paywall", () => {
    for (const facts of [
      { subscription: lapsed, medicineCount: 0, onboarded: false },
      { subscription: lapsed, medicineCount: 4, onboarded: true },
      { subscription: active, medicineCount: 0, onboarded: false },
    ]) {
      expect(entry({ signedIn: true, verified: true, importing: true, ...facts })).toEqual({
        confirmsEmail: false,
        ready: true,
        imports: true,
        lapsed: false,
        newcomer: false,
        reads: false,
        firstScreen: "/import",
      });
    }
  });

  test("IMP-1: the import never opens before the email is confirmed", () => {
    expect(
      entry({
        signedIn: true,
        verified: false,
        subscription: undefined,
        medicineCount: undefined,
        onboarded: false,
        importing: true,
      }).firstScreen,
    ).toBe("/verify-email");
  });
});
