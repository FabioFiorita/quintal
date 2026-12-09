import { translator, type Translate } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { opensOnOnboarding, opensOnPaywall, type AccountAtEntry } from "../subscription/entry.ts";
import { helpWords, onboardingCopy, starterListWords } from "./copy.ts";
import { helpsWith, starterList, tastikOnboarding, type TastikOnboardingAnswers } from "./flow.ts";

interface Words {
  title: string;
  lead?: string;
  options?: Record<string, string>;
  lines?: readonly string[];
  action?: string;
}

const inactive = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-01T00:00:00.000Z" };

describe("Tastik's first run", () => {
  test("follows the approved order, creating the account and confirming its email right before the paywall, with no rating step", () => {
    expect(tastikOnboarding.steps.map((step) => step.kind)).toEqual([
      "promise",
      "question",
      "demo",
      "question",
      "question",
      "question",
      "progress",
      "reveal",
      "account",
      "confirm",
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

  test("offers the first lists in the approved order, each with the kind it becomes", () => {
    const kinds = tastikOnboarding.steps
      .flatMap((step) => (step.id === "lists_most" ? step.options : []))
      .map((name) => {
        const list = starterList({ lists_most: [name], shares_with: ["just_me"] });
        return [name, list.kind, list.items.length > 0];
      });
    expect(kinds).toEqual([
      ["groceries", "stepper", true],
      ["packing", "simple", true],
      ["home", "kanban", true],
      ["counts", "stepper", true],
      ["expenses", "calculator", true],
    ]);
    expect(starterList({ lists_most: ["groceries"], shares_with: ["household"] })).toMatchObject({
      name: "groceries",
      sharedWith: "household",
      items: [
        { item: "milk", count: 2 },
        { item: "bread", count: 1 },
        { item: "apples", count: 6 },
        { item: "coffee", count: 1 },
      ],
    });
  });

  test("asks what gets in the way as a pick-any question people can leave empty", () => {
    expect(tastikOnboarding.steps.find((step) => step.id === "gets_in_way")).toMatchObject({
      choice: "many",
      min: 0,
      options: [
        "scattered",
        "forgetting",
        "losing_count",
        "costs_by_hand",
        "nagging_apps",
        "who_does_what",
      ],
    });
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

  test.each([
    [
      "en",
      "Setting up your Home projects list",
      "How Tastik helps with what you picked",
      ["Your family ticks things off as they buy them", "Everyone sees each change as it happens"],
      ["A board that moves things along", "Ready to share with friends or your team"],
      "Tick things off as you go",
    ],
    [
      "pt-BR",
      "Preparando sua lista de Projetos da casa",
      "Como o Tastik ajuda no que você escolheu",
      ["Sua família marca o que já comprou", "Todo mundo vê cada mudança na hora"],
      ["Um quadro que faz as coisas andarem", "Pronta para dividir com amigos ou a equipe"],
      "Marque conforme compra",
    ],
  ] as const)(
    "in %s, sets up the list with how Tastik helps with each pick, or with the list and who shares it when nothing was picked",
    (locale, title, lead, picked, nonePicked, alone) => {
      const t: Translate = translator(locale);
      const settingUp = onboardingCopy(t).steps.setting_up;
      const wordsFor = (answers: Partial<TastikOnboardingAnswers>) =>
        typeof settingUp === "function" ? settingUp(answers) : settingUp;
      expect(
        wordsFor({
          lists_most: ["home"],
          shares_with: ["household"],
          gets_in_way: ["who_does_what", "forgetting"],
        }),
      ).toEqual({ title, lead, lines: picked });
      expect(
        wordsFor({ lists_most: ["home"], shares_with: ["friends_or_team"], gets_in_way: [] }),
      ).toEqual({ title, lines: nonePicked });
      expect(helpWords(t).forgetting_alone).toBe(alone);
    },
  );

  test.each([
    ["en", "Your Groceries list", "Change anything now or later.", "Save my list"],
    ["pt-BR", "Sua lista de Mercado", "Mude o que quiser agora ou depois.", "Salvar minha lista"],
  ] as const)(
    "in %s, names the starter list the person can change and save",
    (locale, title, lead, action) => {
      const starter = onboardingCopy(translator(locale)).steps.starter_list;
      const words =
        typeof starter === "function"
          ? starter({ lists_most: ["groceries"], shares_with: ["household"] })
          : starter;
      expect(words).toEqual({ title, lead, action });
    },
  );

  test.each(["en", "pt-BR"] as const)("words every step and starter list in %s", (locale) => {
    const t: Translate = translator(locale);
    const copy = onboardingCopy(t);
    const words = starterListWords(t);
    const answers = tastikOnboarding.steps
      .flatMap((candidate) => (candidate.id === "lists_most" ? candidate.options : []))
      .flatMap((name) =>
        (["just_me", "household", "friends_or_team"] as const).map((sharedWith) => ({
          lists_most: [name],
          shares_with: [sharedWith],
        })),
      );
    const steps = Object.values(copy.steps).flatMap((entry): Words[] =>
      typeof entry === "function" ? answers.map((picked) => entry(picked)) : [entry],
    );
    const texts = [
      copy.continue,
      copy.back,
      copy.position(1, 6),
      ...steps.flatMap((step) => [
        step.title,
        ...(step.lead ? [step.lead] : []),
        ...Object.values(step.options ?? {}),
        ...(step.lines ?? []),
        ...(step.action ? [step.action] : []),
      ]),
      ...Object.values(helpWords(t)),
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
