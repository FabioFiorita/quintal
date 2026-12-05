import { createLocalTastikClient } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { entry } from "./entry.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };
const packing = await createLocalTastikClient({
  lists: [{ name: "Packing", kind: "simple" }],
}).listLists();

describe("where the phone app opens", () => {
  test("signed out, on sign in", () => {
    expect(
      entry({ signedIn: false, subscription: undefined, lists: undefined, onboarded: undefined }),
    ).toEqual({ reads: false, welcomes: false, firstScreen: "/sign-in" });
  });

  test("ONB-1: an account with no subscription and no lists sees onboarding once, then the paywall", () => {
    const first = { signedIn: true, subscription: lapsed, lists: [] };
    expect(entry({ ...first, onboarded: false })).toEqual({
      reads: false,
      welcomes: true,
      firstScreen: "/welcome",
    });
    expect(entry({ ...first, onboarded: true })).toEqual({
      reads: false,
      welcomes: false,
      firstScreen: "/subscribe",
    });
  });

  test("PAY-1: a lapsed subscriber with lists opens them read-only, never onboarding or the paywall", () => {
    expect(
      entry({ signedIn: true, subscription: lapsed, lists: packing, onboarded: false }),
    ).toEqual({ reads: true, welcomes: false, firstScreen: "/" });
  });

  test("a lapsed subscriber whose lists didn't load opens the lists, as the web does", () => {
    expect(
      entry({ signedIn: true, subscription: lapsed, lists: undefined, onboarded: true }),
    ).toEqual({ reads: true, welcomes: false, firstScreen: "/" });
  });

  test("a subscriber opens the lists and never sees onboarding", () => {
    expect(
      entry({ signedIn: true, subscription: active, lists: undefined, onboarded: false }),
    ).toEqual({ reads: true, welcomes: false, firstScreen: "/" });
  });

  test("PAY-8: a failed or offline subscription check opens the lists, never the paywall", () => {
    expect(
      entry({ signedIn: true, subscription: undefined, lists: undefined, onboarded: false }),
    ).toEqual({ reads: true, welcomes: false, firstScreen: "/" });
  });
});
