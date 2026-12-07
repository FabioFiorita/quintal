import { translator, type Translate } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { opensOnOnboarding, opensOnPaywall, type AccountAtEntry } from "../subscription/entry.ts";
import { onboardingCopy, starterListWords } from "./copy.ts";
import { starterList, tastikOnboarding } from "./flow.ts";

interface Words {
  title: string;
  lead?: string;
  options?: Record<string, string>;
  lines?: readonly string[];
}

const inactive = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-01T00:00:00.000Z" };

describe("Tastik's first run", () => {
  test("follows the approved order, creating the account right before the paywall, with no rating step", () => {
    expect(tastikOnboarding.steps.map((step) => step.kind)).toEqual([
      "promise",
      "demo",
      "question",
      "question",
      "question",
      "progress",
      "reveal",
      "account",
      "paywall",
    ]);
  });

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

  test("suggests a starter list of the kind people said they list most", () => {
    const kinds = tastikOnboarding.steps
      .flatMap((step) => (step.id === "lists_most" ? step.options : []))
      .map((name) => {
        const list = starterList({ lists_most: [name], shares_with: ["just_me"] });
        return [name, list.kind, list.items.length > 0];
      });
    expect(kinds).toEqual([
      ["groceries", "simple", true],
      ["tasks", "kanban", true],
      ["counts", "stepper", true],
      ["expenses", "calculator", true],
      ["packing", "simple", true],
    ]);
    expect(starterList({ lists_most: ["counts"], shares_with: ["small_team"] })).toMatchObject({
      name: "counts",
      sharedWith: "small_team",
      items: [
        { item: "water", count: 6 },
        { item: "pages", count: 20 },
        { item: "walks", count: 3 },
      ],
    });
  });

  test.each(["en", "pt-BR"] as const)("words every step and starter list in %s", (locale) => {
    const t: Translate = translator(locale);
    const copy = onboardingCopy(t);
    const words = starterListWords(t);
    const texts = [
      copy.continue,
      copy.back,
      copy.position(1, 6),
      ...Object.values(copy.steps).flatMap((entry) => {
        const step: Words = typeof entry === "function" ? entry({}) : entry;
        return [
          step.title,
          ...(step.lead ? [step.lead] : []),
          ...Object.values(step.options ?? {}),
          ...(step.lines ?? []),
        ];
      }),
      ...Object.values(words.names),
      ...Object.values(words.sharing),
      ...Object.values(words.items),
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/^onboarding\./);
      expect(text).not.toMatch(/[–—]/);
    }
  });
});
