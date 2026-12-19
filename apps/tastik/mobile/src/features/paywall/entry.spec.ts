import { createLocalTastikClient } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { entry, newListScreen } from "./entry.ts";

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
  test("deleting the last list after a qualifying import still opens Your lists", () => {
    const account = {
      signedIn: true,
      verified: true,
      subscription: lapsed,
      lists: [],
      invitations: [],
      reachedAccount: false,
      importing: false,
    };
    expect(entry({ ...account, v4ActiveLists: { listIds: [] } }).firstScreen).toBe("/");
    expect(entry({ ...account, v4ActiveLists: null }).firstScreen).toBe("/subscribe");
  });

  test("an unconfirmed email opens on Check your email, before the paywall or the lists, when this device's first run never reached the account step", () => {
    for (const facts of [
      { subscription: lapsed, lists: [], invitations: [], reachedAccount: false, importing: false },
      {
        subscription: active,
        lists: packing,
        invitations: [],
        reachedAccount: false,
        importing: false,
      },
      {
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        reachedAccount: false,
        importing: false,
      },
    ]) {
      expect(entry({ signedIn: true, verified: false, ...facts })).toEqual({
        signsIn: false,
        confirmsEmail: true,
        ready: false,
        reads: false,
        imports: false,
        welcomes: false,
        welcomesBack: false,
        firstScreen: "/verify-email",
      });
    }
  });

  test("an account made in the first run confirms its email as one of the first run's steps", () => {
    for (const facts of [
      { subscription: lapsed, lists: [], invitations: [], reachedAccount: true, importing: false },
      {
        subscription: active,
        lists: packing,
        invitations: [invitation],
        reachedAccount: true,
        importing: false,
      },
      {
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        reachedAccount: true,
        importing: true,
      },
    ]) {
      expect(entry({ signedIn: true, verified: false, ...facts })).toEqual({
        signsIn: false,
        confirmsEmail: false,
        ready: false,
        reads: false,
        imports: false,
        welcomes: true,
        welcomesBack: false,
        firstScreen: "/welcome",
      });
    }
  });

  test("ONB-1: signed out, on the welcome, the first step of the first run", () => {
    expect(
      entry({
        signedIn: false,
        verified: false,
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        reachedAccount: false,
        importing: false,
      }),
    ).toEqual({
      signsIn: true,
      confirmsEmail: false,
      ready: false,
      reads: false,
      imports: false,
      welcomes: true,
      welcomesBack: false,
      firstScreen: "/welcome",
    });
  });

  test("ONB-1: an account with no subscription and no lists picks the first run up only where this device left it at the account step, else opens the paywall", () => {
    const first = {
      signedIn: true,
      verified: true,
      subscription: lapsed,
      lists: [],
      invitations: [],
    };
    expect(entry({ ...first, reachedAccount: true, importing: false })).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: false,
      imports: false,
      welcomes: true,
      welcomesBack: false,
      firstScreen: "/welcome",
    });
    expect(entry({ ...first, reachedAccount: false, importing: false })).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: false,
      imports: false,
      welcomes: false,
      welcomesBack: false,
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
        reachedAccount: true,
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      welcomesBack: false,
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
        reachedAccount: true,
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      welcomesBack: false,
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
        reachedAccount: true,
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
        reachedAccount: true,
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      welcomesBack: false,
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
        reachedAccount: true,
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      welcomesBack: false,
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
        reachedAccount: false,
        importing: false,
      }),
    ).toEqual({
      signsIn: false,
      confirmsEmail: false,
      ready: true,
      reads: true,
      imports: false,
      welcomes: false,
      welcomesBack: false,
      firstScreen: "/",
    });
  });

  test("IMP-1: Tastik 4's lists on the phone open the offer right after sign-in, before the rest of onboarding or the paywall", () => {
    for (const facts of [
      { subscription: lapsed, lists: [], invitations: [], reachedAccount: false },
      { subscription: lapsed, lists: [], invitations: [], reachedAccount: true },
      { subscription: active, lists: packing, invitations: [], reachedAccount: true },
      {
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        reachedAccount: false,
      },
    ]) {
      expect(entry({ signedIn: true, verified: true, importing: true, ...facts })).toEqual({
        signsIn: false,
        confirmsEmail: false,
        ready: true,
        reads: false,
        imports: true,
        welcomes: false,
        welcomesBack: false,
        firstScreen: "/import",
      });
    }
  });

  test("the offer waits for sign-in and a confirmed email", () => {
    const facts = {
      subscription: undefined,
      lists: undefined,
      invitations: undefined,
      reachedAccount: false,
    };
    expect(entry({ signedIn: false, verified: false, importing: true, ...facts })).toMatchObject({
      imports: false,
      firstScreen: "/welcome",
    });
    expect(entry({ signedIn: true, verified: false, importing: true, ...facts })).toMatchObject({
      imports: false,
      firstScreen: "/verify-email",
    });
  });

  test("signed out with Tastik 4's data on the phone, Welcome back opens in place of the first run", () => {
    expect(
      entry({
        signedIn: false,
        verified: false,
        subscription: undefined,
        lists: undefined,
        invitations: undefined,
        reachedAccount: false,
        importing: false,
        returning: true,
      }),
    ).toEqual({
      signsIn: true,
      confirmsEmail: false,
      ready: false,
      reads: false,
      imports: false,
      welcomes: true,
      welcomesBack: true,
      firstScreen: "/welcome",
    });
  });
});

describe("what New list opens", () => {
  const shared = packing.map((list) => ({ ...list, role: "editor" as const }));
  const invited = { subscription: lapsed, v4ActiveLists: null, lists: shared };

  test.each([
    ["someone invited, with no plan and no list of their own, starts the first run", invited, true],
    ["so does someone whose shared list is gone", { ...invited, lists: [] }, true],
    ["a subscriber gets the form", { ...invited, subscription: active }, false],
    ["someone with a list of their own gets the form", { ...invited, lists: packing }, false],
    [
      "someone with the old free lists gets the form",
      { ...invited, v4ActiveLists: { listIds: [] } },
      false,
    ],
    [
      "a failed check gets the form",
      { subscription: undefined, v4ActiveLists: undefined, lists: undefined },
      false,
    ],
  ])("%s", (_who, facts, firstRun) => {
    expect(newListScreen(facts)).toBe(firstRun ? "/first-list" : "/new-list");
  });
});
