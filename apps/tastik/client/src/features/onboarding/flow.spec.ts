import { translator, type Translate } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { opensOnOnboarding } from "../subscription/entry.ts";
import { onboardingCopy, starterListWords } from "./copy.ts";
import { starterList, tastikOnboarding } from "./flow.ts";

const inactive = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-01T00:00:00.000Z" };

describe("Tastik's first run", () => {
  test("follows the approved order and ends on the paywall, with no rating step", () => {
    expect(tastikOnboarding.steps.map((step) => step.kind)).toEqual([
      "promise",
      "demo",
      "question",
      "question",
      "progress",
      "reveal",
      "paywall",
    ]);
  });

  test("opens for a new account on a device that hasn't been through it", () => {
    expect(opensOnOnboarding(inactive, [], false)).toBe(true);
    expect(opensOnOnboarding(inactive, [], true)).toBe(false);
    expect(opensOnOnboarding(active, [], false)).toBe(false);
    expect(
      opensOnOnboarding(inactive, [{ id: "a" }] as Parameters<typeof opensOnOnboarding>[1], false),
    ).toBe(false);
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
      ...Object.values(copy.steps).flatMap((step) => [
        step.title,
        ...("lead" in step && step.lead ? [step.lead] : []),
        ...("options" in step ? Object.values(step.options) : []),
        ...("lines" in step ? step.lines : []),
      ]),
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
