import { describe, expect, test } from "vitest";
import { entry as decide, type EntryFacts } from "./entry.ts";

function entry(
  facts: Omit<EntryFacts, "returning" | "carriedOver"> &
    Partial<Pick<EntryFacts, "returning" | "carriedOver">>,
) {
  return decide({ returning: false, carriedOver: false, ...facts });
}

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };
const forGood = { active: true, expiresAt: null };

describe("where the phone app opens", () => {
  test("an unconfirmed email opens on Check your email, before the paywall or Today, when this device's first run never reached the account step", () => {
    for (const facts of [
      { subscription: lapsed, medicineCount: 0, reachedAccount: false, importing: false },
      { subscription: active, medicineCount: 3, reachedAccount: false, importing: false },
      {
        subscription: undefined,
        medicineCount: undefined,
        reachedAccount: false,
        importing: false,
      },
    ]) {
      expect(entry({ signedIn: true, verified: false, ...facts })).toEqual({
        signsIn: false,
        confirmsEmail: true,
        ready: false,
        lapsed: false,
        newcomer: false,
        welcomes: false,
        reads: false,
        imports: false,
        welcomesBack: false,
        carriedOver: false,
        firstScreen: "/verify-email",
      });
    }
  });

  test.each([false, true])(
    "an account made in the first run confirms its email as one of the first run's steps, from the old app or not (%s)",
    (returning) => {
      for (const facts of [
        { subscription: lapsed, medicineCount: 0, reachedAccount: true, importing: false },
        { subscription: active, medicineCount: 3, reachedAccount: true, importing: false },
        {
          subscription: undefined,
          medicineCount: undefined,
          reachedAccount: true,
          importing: false,
        },
      ]) {
        expect(entry({ signedIn: true, verified: false, returning, ...facts })).toEqual({
          signsIn: false,
          confirmsEmail: false,
          ready: false,
          lapsed: false,
          newcomer: false,
          welcomes: true,
          welcomesBack: false,
          carriedOver: false,
          reads: false,
          imports: false,
          firstScreen: "/onboarding",
        });
      }
    },
  );

  test("ONB-1: signed out, on the welcome, the first step of the first run", () => {
    expect(
      entry({
        signedIn: false,
        verified: false,
        subscription: undefined,
        medicineCount: undefined,
        reachedAccount: true,
        importing: false,
      }),
    ).toEqual({
      signsIn: true,
      confirmsEmail: false,
      ready: false,
      lapsed: false,
      newcomer: false,
      welcomes: true,
      reads: false,
      imports: false,
      welcomesBack: false,
      carriedOver: false,
      firstScreen: "/onboarding",
    });
  });

  test("SUB-1: a brand-new account without a subscription picks the first run up only where this device left it at the account step, else opens the paywall", () => {
    const first = { signedIn: true, verified: true, subscription: lapsed, medicineCount: 0 };
    expect(entry({ ...first, reachedAccount: true, importing: false })).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: true,
      newcomer: true,
      welcomes: true,
      reads: false,
      imports: false,
      welcomesBack: false,
      carriedOver: false,
      firstScreen: "/onboarding",
    });
    expect(entry({ ...first, reachedAccount: false, importing: false }).firstScreen).toBe(
      "/subscribe",
    );
  });

  test("SUB-12: a lapsed subscriber with medicines keeps reading Today", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        medicineCount: 3,
        reachedAccount: true,
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: true,
      newcomer: false,
      welcomes: false,
      reads: true,
      imports: false,
      welcomesBack: false,
      carriedOver: false,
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
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
      welcomes: false,
      reads: true,
      imports: false,
      welcomesBack: false,
      carriedOver: false,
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
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
      welcomes: false,
      reads: true,
      imports: false,
      welcomesBack: false,
      carriedOver: false,
      firstScreen: "/",
    });
  });

  test("IMP-1: an account with old medicines on this phone opens on the import right after sign-in, before the rest of onboarding or the paywall", () => {
    for (const facts of [
      { subscription: lapsed, medicineCount: 0, reachedAccount: true },
      { subscription: lapsed, medicineCount: 4, reachedAccount: false },
      { subscription: active, medicineCount: 0, reachedAccount: true },
    ]) {
      expect(entry({ signedIn: true, verified: true, importing: true, ...facts })).toEqual({
        signsIn: false,
        confirmsEmail: false,
        ready: true,
        imports: true,
        lapsed: false,
        newcomer: false,
        welcomes: false,
        reads: false,
        welcomesBack: false,
        carriedOver: false,
        firstScreen: "/import",
      });
    }
  });

  test("IMP-1: the import never opens before sign-in or before the email is confirmed", () => {
    const facts = {
      subscription: undefined,
      medicineCount: undefined,
      reachedAccount: false,
      importing: true,
    };
    expect(entry({ signedIn: false, verified: false, ...facts }).firstScreen).toBe("/onboarding");
    expect(entry({ signedIn: true, verified: false, ...facts }).firstScreen).toBe("/verify-email");
  });

  test("signed out with the old app's data on the phone, the welcome back opens in place of the first run", () => {
    expect(
      entry({
        signedIn: false,
        verified: false,
        subscription: undefined,
        medicineCount: undefined,
        reachedAccount: false,
        importing: false,
        returning: true,
      }),
    ).toEqual({
      signsIn: true,
      confirmsEmail: false,
      ready: false,
      lapsed: false,
      newcomer: false,
      welcomes: true,
      welcomesBack: true,
      carriedOver: false,
      reads: false,
      imports: false,
      firstScreen: "/onboarding",
    });
  });

  test("SUB-5: an old buyer, after the import, hears once that the purchase still counts, then opens Today and never the paywall", () => {
    const facts = {
      signedIn: true,
      verified: true,
      subscription: forGood,
      medicineCount: 3,
      reachedAccount: false,
      returning: true,
    };
    expect(entry({ ...facts, importing: true, carriedOver: true }).firstScreen).toBe("/import");
    expect(entry({ ...facts, importing: false, carriedOver: true })).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      lapsed: false,
      newcomer: false,
      welcomes: false,
      welcomesBack: false,
      carriedOver: true,
      reads: false,
      imports: false,
      firstScreen: "/kept-purchase",
    });
    expect(entry({ ...facts, importing: false, carriedOver: false })).toMatchObject({
      lapsed: false,
      reads: true,
      firstScreen: "/",
    });
  });

  test("SUB-5: only the server grants an old purchase: until it says active, the person stays on the no-plan path", () => {
    const facts = {
      signedIn: true,
      verified: true,
      subscription: lapsed,
      reachedAccount: false,
      importing: false,
      returning: true,
      carriedOver: true,
    };
    expect(entry({ ...facts, medicineCount: 3 })).toMatchObject({
      carriedOver: false,
      lapsed: true,
      firstScreen: "/",
    });
    expect(entry({ ...facts, medicineCount: 0 }).firstScreen).toBe("/subscribe");
    expect(entry({ ...facts, medicineCount: 0, imported: true }).firstScreen).toBe("/");
  });

  test("someone coming back from the old app without a purchase lands where a new account with no plan lands, and skipping the import opens the paywall", () => {
    const facts = {
      signedIn: true,
      verified: true,
      subscription: lapsed,
      importing: false,
      returning: true,
      carriedOver: false,
    };
    expect(entry({ ...facts, medicineCount: 3, reachedAccount: false })).toMatchObject({
      lapsed: true,
      reads: true,
      firstScreen: "/",
    });
    for (const reachedAccount of [false, true]) {
      expect(entry({ ...facts, medicineCount: 0, reachedAccount })).toMatchObject({
        newcomer: true,
        welcomes: false,
        firstScreen: "/subscribe",
      });
    }
  });
});
