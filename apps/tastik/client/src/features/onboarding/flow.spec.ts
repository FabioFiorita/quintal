import { describe, expect, test } from "vitest";
import { opensOnOnboarding, opensOnPaywall, type AccountAtEntry } from "../subscription/entry.ts";

const inactive = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-01T00:00:00.000Z" };

describe("Tastik's first run", () => {
  test("picks up after sign-in only on a device that reached the account step, else opens the paywall", () => {
    const empty = { subscription: inactive, lists: [], invitations: [] };
    expect(opensOnOnboarding(empty, true)).toBe(true);
    expect(opensOnOnboarding(empty, false)).toBe(false);
    expect(opensOnPaywall(empty)).toBe(true);
    expect(opensOnPaywall({ ...empty, v4ActiveLists: { listIds: [] } })).toBe(false);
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
});
