import { describe, expect, test } from "vitest";
import { opensOnOnboarding, opensOnPaywall, type AccountAtEntry } from "../subscription/entry.ts";
import { helpsWith } from "./flow.ts";

const inactive = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-01T00:00:00.000Z" };

describe("Tastik's first run", () => {
  test("picks up after sign-in only on a device that reached the account step, else opens the paywall", () => {
    const empty = { subscription: inactive, lists: [], invitations: [] };
    expect(opensOnOnboarding(empty, true)).toBe(true);
    expect(opensOnOnboarding(empty, false)).toBe(false);
    expect(opensOnPaywall(empty)).toBe(true);
    expect(opensOnOnboarding({ ...empty, subscription: active }, true)).toBe(false);
    expect(
      opensOnOnboarding({ ...empty, lists: [{ id: "a" }] as AccountAtEntry["lists"] }, true),
    ).toBe(false);
  });

  test("never opens for an account invited to someone else's list", () => {
    const invited = {
      subscription: inactive,
      lists: [],
      invitations: [
        {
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
        } as const,
      ],
    };
    expect(opensOnOnboarding(invited, true)).toBe(false);
    expect(opensOnPaywall(invited)).toBe(false);
  });

  test("shows up to three ways Tastik helps, only from what gets in the way", () => {
    const shared = { shares_with: ["household"] } as const;
    expect(helpsWith({ ...shared, gets_in_way: [] })).toEqual([]);
    expect(helpsWith(shared)).toEqual([]);
    expect(helpsWith({ shares_with: ["just_me"], gets_in_way: ["forgetting"] })).toEqual([
      "forgetting_alone",
    ]);
    expect(helpsWith({ shares_with: ["friends_or_team"], gets_in_way: ["forgetting"] })).toEqual([
      "forgetting_group",
    ]);
    expect(
      helpsWith({
        ...shared,
        gets_in_way: ["who_does_what", "nagging_apps", "costs_by_hand", "scattered"],
      }),
    ).toEqual(["scattered", "costs_by_hand", "nagging_apps"]);
  });
});
