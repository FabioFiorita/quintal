import { expect, test } from "vitest";
import { entry } from "./entry.ts";

const closed = {
  signsIn: false,
  confirmsEmail: false,
  ready: false,
  imports: false,
  newcomer: false,
  welcomes: false,
  welcomesBack: false,
  reads: false,
};
const opensWelcome = { ...closed, signsIn: true, welcomes: true, firstScreen: "/welcome" };
const opensHome = { ...closed, ready: true, reads: true, firstScreen: "/" };
const opensImport = { ...closed, ready: true, imports: true, firstScreen: "/import" };
const opensPaywall = { ...closed, ready: true, newcomer: true, firstScreen: "/subscribe" };

const signedIn = {
  signedIn: true,
  verified: true,
  reachedAccount: false,
  importing: false,
  returning: false,
  signedInHere: false,
  newcomer: false,
  returningSkipsWelcome: false,
};
const signedOut = { ...signedIn, signedIn: false, verified: false };
const unconfirmed = { ...signedIn, verified: false };
const newcomer = { ...signedIn, newcomer: true };
const leftAtAccount = { ...newcomer, reachedAccount: true };

test.each([
  ["signed out, the first run", signedOut, opensWelcome],
  ["signed out, never the import", { ...signedOut, importing: true }, opensWelcome],
  [
    "signed out with old data on the phone, the welcome back",
    { ...signedOut, returning: true },
    { ...opensWelcome, welcomesBack: true },
  ],
  [
    "signed out with old data on a phone that has signed in before, the first run",
    { ...signedOut, returning: true, signedInHere: true },
    opensWelcome,
  ],
  [
    "an unconfirmed email, Check your email",
    { ...unconfirmed, importing: true },
    { ...closed, confirmsEmail: true, firstScreen: "/verify-email" },
  ],
  [
    "an unconfirmed email from this phone's first run, the first run",
    { ...unconfirmed, reachedAccount: true },
    { ...opensWelcome, signsIn: false },
  ],
  ["someone with a plan or something of their own, the first screen", signedIn, opensHome],
  ["a newcomer, the paywall", newcomer, opensPaywall],
  [
    "a newcomer who left the first run at the account step, the first run",
    leftAtAccount,
    { ...opensPaywall, welcomes: true, firstScreen: "/welcome" },
  ],
  [
    "IMP-1: old data on the phone, the import before the first run or the paywall",
    { ...leftAtAccount, importing: true },
    opensImport,
  ],
  [
    "a newcomer back from the old app, where that skips the first run, the paywall",
    { ...leftAtAccount, returning: true, returningSkipsWelcome: true },
    opensPaywall,
  ],
])("opens for %s", (_who, facts, opens) => {
  expect(entry(facts)).toEqual(opens);
});
