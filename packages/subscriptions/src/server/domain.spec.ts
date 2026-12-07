import { expect, test } from "vitest";
import {
  confirmedLapsed,
  freshSubscription,
  recheckInactiveAfterMs,
  type StoredSubscription,
  type SubscriptionStore,
} from "./domain.ts";
import { createLocalRevenueCat } from "./local.ts";

const day = 24 * 60 * 60 * 1000;
const start = Date.parse("2026-12-01T12:00:00.000Z");
const iso = (at: number) => new Date(at).toISOString();

function setup() {
  const rows = new Map<string, StoredSubscription>();
  const store: SubscriptionStore = {
    get: async (accountId) => rows.get(accountId) ?? null,
    save: async (accountId, subscription) => {
      rows.set(accountId, subscription);
    },
    rememberReader: async () => {},
  };
  const local = createLocalRevenueCat();
  let now = start;
  const context = { store, revenueCat: local.revenueCat, now: () => iso(now) };
  return {
    local,
    rows,
    check: (accountId: string) => confirmedLapsed(context, accountId),
    open: (accountId: string) => freshSubscription(context, accountId),
    later: (ms: number) => {
      now += ms;
    },
  };
}

test("a plan that ran out keeps the day it ended through every later check", async () => {
  const { local, rows, check, later } = setup();
  local.subscribe("ana", iso(start + day));
  expect(await check("ana")).toBe(false);
  local.subscribers.delete("ana");
  later(2 * day);
  expect(await check("ana")).toBe(true);
  expect(rows.get("ana")).toMatchObject({ active: false, expiresAt: iso(start + day) });
  later(recheckInactiveAfterMs + 1);
  expect(await check("ana")).toBe(true);
  expect(rows.get("ana")).toMatchObject({ active: false, expiresAt: iso(start + day) });
});

test("a plan taken away before its end keeps the moment it was first seen gone", async () => {
  const { local, rows, check, open, later } = setup();
  local.subscribe("bia", iso(start + 30 * day));
  expect(await open("bia")).toMatchObject({ active: true });
  local.subscribers.delete("bia");
  later(day);
  expect(await open("bia")).toEqual({ active: false, expiresAt: null });
  expect(rows.get("bia")?.expiresAt).toBe(iso(start + day));
  later(recheckInactiveAfterMs + 1);
  expect(await check("bia")).toBe(true);
  expect(rows.get("bia")?.expiresAt).toBe(iso(start + day));
});

test("an account that never paid has no end date", async () => {
  const { rows, check, later } = setup();
  expect(await check("caio")).toBe(true);
  later(recheckInactiveAfterMs + 1);
  expect(await check("caio")).toBe(true);
  expect(rows.get("caio")).toMatchObject({ active: false, expiresAt: null });
});

test("a failed store check writes nothing", async () => {
  const { local, rows, check, later } = setup();
  local.subscribe("dani", iso(start + day));
  await check("dani");
  const before = rows.get("dani");
  local.subscribers.delete("dani");
  local.unreachable = true;
  later(2 * day);
  await expect(check("dani")).resolves.toBe(false);
  expect(rows.get("dani")).toEqual(before);
  local.unreachable = false;
  await expect(check("dani")).resolves.toBe(true);
  expect(rows.get("dani")?.expiresAt).toBe(iso(start + day));
});

test("a plan with no end date that is taken away keeps the moment it was first seen gone", async () => {
  const { local, rows, check, open, later } = setup();
  local.subscribe("edu", null);
  expect(await open("edu")).toMatchObject({ active: true, expiresAt: null });
  local.subscribers.delete("edu");
  later(day);
  expect(await open("edu")).toEqual({ active: false, expiresAt: null });
  expect(rows.get("edu")).toMatchObject({ active: false, expiresAt: iso(start + day) });
  later(recheckInactiveAfterMs + 1);
  expect(await check("edu")).toBe(true);
  expect(rows.get("edu")?.expiresAt).toBe(iso(start + day));
});
