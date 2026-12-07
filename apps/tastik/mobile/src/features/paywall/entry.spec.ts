import { createLocalTastikClient } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { entry } from "./entry.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };
const packing = await createLocalTastikClient({
  lists: [{ name: "Packing", kind: "simple" }],
}).listLists();
const invitation = {
  id: "00000000-0000-4000-8000-000000000001",
  createdAt: "2026-12-01T10:00:00.000Z",
  list: {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Groceries",
    kind: "simple",
    icon: "list",
    color: "stone",
  },
  from: { name: "Ana", email: "ana@example.com" },
} as const;

describe("where the phone app opens", () => {
  test("an unconfirmed email opens on Check your email, before onboarding, the paywall or the lists", () => {
    for (const facts of [
      { subscription: lapsed, lists: [], invitations: [], onboarded: false, importing: false },
      { subscription: lapsed, lists: [], invitations: [], onboarded: true, importing: false },
      { subscription: active, lists: packing, invitations: [], onboarded: true, importing: false },
      {
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        onboarded: undefined,
        importing: false,
      },
    ]) {
      expect(entry({ signedIn: true, verified: false, ...facts })).toEqual({
        confirmsEmail: true,
        ready: false,
        reads: false,
        imports: false,
        welcomes: false,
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
        lists: undefined,
        invitations: undefined,
        onboarded: undefined,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: false,
      reads: false,
      imports: false,
      welcomes: false,
      firstScreen: "/sign-in",
    });
  });

  test("ONB-1: an account with no subscription and no lists sees onboarding once, then the paywall", () => {
    const first = {
      signedIn: true,
      verified: true,
      subscription: lapsed,
      lists: [],
      invitations: [],
    };
    expect(entry({ ...first, onboarded: false, importing: false })).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: false,
      imports: false,
      welcomes: true,
      firstScreen: "/welcome",
    });
    expect(entry({ ...first, onboarded: true, importing: false })).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: false,
      imports: false,
      welcomes: false,
      firstScreen: "/subscribe",
    });
  });

  test("PAY-1: a lapsed subscriber with lists opens them read-only, never onboarding or the paywall", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        lists: packing,
        invitations: [],
        onboarded: false,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      firstScreen: "/",
    });
  });

  test("SHR-14: an account without a subscription or lists of its own, invited to a list, opens the lists to answer the invitation", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        lists: [],
        invitations: [invitation],
        onboarded: false,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      firstScreen: "/",
    });
  });

  test("an account without a subscription whose invitations didn't load opens the lists", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        lists: [],
        invitations: undefined,
        onboarded: true,
        importing: false,
      }),
    ).toMatchObject({ reads: true, firstScreen: "/" });
  });

  test("a lapsed subscriber whose lists didn't load opens the lists, as the web does", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: lapsed,
        lists: undefined,
        invitations: undefined,
        onboarded: true,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      firstScreen: "/",
    });
  });

  test("a subscriber opens the lists and never sees onboarding", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: active,
        lists: undefined,
        invitations: undefined,
        onboarded: false,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      firstScreen: "/",
    });
  });

  test("PAY-8: a failed or offline subscription check opens the lists, never the paywall", () => {
    expect(
      entry({
        signedIn: true,
        verified: true,
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        onboarded: false,
        importing: false,
      }),
    ).toEqual({
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      firstScreen: "/",
    });
  });

  test("IMP-1: Tastik 4's lists on the phone open the offer right after sign-in, before onboarding or the paywall", () => {
    for (const facts of [
      { subscription: lapsed, lists: [], invitations: [], onboarded: false },
      { subscription: lapsed, lists: [], invitations: [], onboarded: true },
      { subscription: active, lists: packing, invitations: [], onboarded: true },
      { subscription: undefined, lists: undefined, invitations: undefined, onboarded: undefined },
    ]) {
      expect(entry({ signedIn: true, verified: true, importing: true, ...facts })).toEqual({
        confirmsEmail: false,
        ready: true,
        reads: false,
        imports: true,
        welcomes: false,
        firstScreen: "/import",
      });
    }
  });

  test("the offer waits for sign-in and a confirmed email", () => {
    const facts = { subscription: undefined, lists: undefined, invitations: undefined };
    expect(
      entry({ signedIn: false, verified: false, importing: true, onboarded: undefined, ...facts }),
    ).toMatchObject({ imports: false, firstScreen: "/sign-in" });
    expect(
      entry({ signedIn: true, verified: false, importing: true, onboarded: undefined, ...facts }),
    ).toMatchObject({ imports: false, firstScreen: "/verify-email" });
  });
});
