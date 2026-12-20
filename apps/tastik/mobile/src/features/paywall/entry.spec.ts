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

const nowhere = {
  signsIn: false,
  confirmsEmail: false,
  ready: false,
  reads: false,
  imports: false,
  welcomes: false,
  welcomesBack: false,
};
const signedIn = {
  signedIn: true,
  verified: true,
  subscription: lapsed,
  lists: [],
  invitations: [],
  reachedAccount: false,
  importing: false,
};
const unread = { subscription: undefined, lists: undefined, invitations: undefined };
const signedOut = { ...signedIn, ...unread, signedIn: false, verified: false };
const unconfirmed = { ...signedIn, verified: false };

const opensVerifyEmail = { ...nowhere, confirmsEmail: true, firstScreen: "/verify-email" };
const opensLists = { ...nowhere, ready: true, reads: true, firstScreen: "/" };
const opensImport = { ...nowhere, ready: true, imports: true, firstScreen: "/import" };
const opensPaywall = { ...nowhere, ready: true, firstScreen: "/subscribe" };
const opensWelcome = { ...nowhere, welcomes: true, firstScreen: "/welcome" };
const opensSignedOut = { ...opensWelcome, signsIn: true };

describe("where the phone app opens", () => {
  test.each([
    ["signed out, the first run", signedOut, opensSignedOut],
    [
      "signed out with Tastik 4's data on the phone, Welcome back",
      { ...signedOut, returning: true },
      { ...opensSignedOut, welcomesBack: true },
    ],
    ["signed out, never the import", { ...signedOut, importing: true }, opensSignedOut],
    ["an unconfirmed email, Check your email", unconfirmed, opensVerifyEmail],
    [
      "an unconfirmed email, before the import and the account's lists",
      { ...unconfirmed, ...unread, importing: true },
      opensVerifyEmail,
    ],
    [
      "an unconfirmed email from this device's first run, the first run",
      { ...unconfirmed, reachedAccount: true },
      opensWelcome,
    ],
    ["no plan and no lists, the paywall", signedIn, opensPaywall],
    [
      "no plan and no lists, the first run this device left at the account step",
      { ...signedIn, reachedAccount: true },
      { ...opensWelcome, ready: true },
    ],
    [
      "PAY-1: a lapsed subscriber with lists, the lists",
      { ...signedIn, lists: packing, reachedAccount: true },
      opensLists,
    ],
    [
      "a lapsed subscriber whose lists didn't load, the lists",
      { ...signedIn, ...unread, subscription: lapsed, reachedAccount: true },
      opensLists,
    ],
    [
      "SHR-14: no plan and no lists but an invitation, the lists",
      { ...signedIn, invitations: [invitation], reachedAccount: true },
      opensLists,
    ],
    [
      "no plan and invitations that didn't load, the lists",
      { ...signedIn, invitations: undefined, reachedAccount: true },
      opensLists,
    ],
    [
      "a subscriber, the lists and never the first run",
      { ...signedIn, ...unread, subscription: active, reachedAccount: true },
      opensLists,
    ],
    [
      "PAY-8: a failed or offline subscription check, the lists",
      { ...signedIn, ...unread },
      opensLists,
    ],
    [
      "an imported account that deleted its last free list, the lists",
      { ...signedIn, v4ActiveLists: { listIds: [] } },
      opensLists,
    ],
    [
      "IMP-1: Tastik 4's lists on the phone, the import before the first run",
      { ...signedIn, importing: true, reachedAccount: true },
      opensImport,
    ],
    [
      "IMP-1: Tastik 4's lists on a subscriber's phone, the import before the lists",
      { ...signedIn, subscription: active, lists: packing, importing: true },
      opensImport,
    ],
  ])("%s", (_who, facts, opens) => {
    expect(entry(facts)).toEqual(opens);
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
