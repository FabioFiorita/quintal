import {
  defineOnboarding,
  foundUsQuestion,
  type OnboardingAnswers,
} from "@quintal/onboarding/contracts";
import type { ListColor, ListIcon, ListKind } from "@tastik/contracts";

const settingUpMilliseconds = 2400;

export function settingUpBeat(items: number) {
  return settingUpMilliseconds / (items + 1);
}

export const tastikOnboarding = defineOnboarding({
  id: "tastik_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    {
      kind: "question",
      id: "lists_most",
      choice: "one",
      options: ["groceries", "packing", "home", "counts", "expenses"],
    },
    { kind: "demo", id: "demo" },
    {
      kind: "question",
      id: "shares_with",
      choice: "one",
      options: ["just_me", "household", "friends_or_team"],
    },
    {
      kind: "question",
      id: "gets_in_way",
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
    },
    foundUsQuestion,
    { kind: "progress", id: "setting_up", milliseconds: settingUpMilliseconds },
    { kind: "reveal", id: "starter_list" },
    { kind: "account", id: "save_list" },
    { kind: "confirm", id: "confirm_email" },
    { kind: "paywall", id: "paywall" },
  ],
});

export type TastikOnboarding = typeof tastikOnboarding;
export type TastikOnboardingAnswers = OnboardingAnswers<TastikOnboarding>;
export type StarterListName = TastikOnboardingAnswers["lists_most"][number];
export type SharedWith = TastikOnboardingAnswers["shares_with"][number];
export type InTheWay = TastikOnboardingAnswers["gets_in_way"][number];
export type HelpLine =
  | Exclude<InTheWay, "forgetting">
  | "forgetting_alone"
  | "forgetting_family"
  | "forgetting_group";

export function helpsWith(
  answers: Partial<Pick<TastikOnboardingAnswers, "shares_with" | "gets_in_way">>,
): HelpLine[] {
  const options = tastikOnboarding.steps.flatMap((step) =>
    step.id === "gets_in_way" ? step.options : [],
  );
  const picked = answers.gets_in_way ?? [];
  return options
    .filter((option) => picked.includes(option))
    .slice(0, 3)
    .map((option) => (option === "forgetting" ? forgettingLine(answers) : option));
}

export function forgettingLine(
  answers: Partial<Pick<TastikOnboardingAnswers, "shares_with">>,
): Extract<HelpLine, `forgetting_${string}`> {
  const sharedWith = answers.shares_with?.[0];
  if (sharedWith === "just_me") return "forgetting_alone";
  return sharedWith === "friends_or_team" ? "forgetting_group" : "forgetting_family";
}

export const starterItems = {
  milk: { count: 2 },
  bread: { count: 1 },
  apples: { count: 6 },
  coffee: { count: 1 },
  plan_week: { stage: "done" },
  fix_shelf: { stage: "doing" },
  call_plumber: { stage: "todo" },
  water: { count: 6 },
  pages: { count: 20 },
  walks: { count: 3 },
  groceries: { amount: 84.5 },
  dinner: { amount: 62 },
  gas: { amount: 40 },
  passport: { done: true },
  charger: {},
  sunscreen: {},
  swimsuit: {},
} as const satisfies Record<
  string,
  { done?: boolean; count?: number; amount?: number; stage?: "todo" | "doing" | "done" }
>;
export type StarterItem = keyof typeof starterItems;

export const starterLists = {
  groceries: {
    kind: "stepper",
    icon: "cart",
    color: "green",
    items: ["milk", "bread", "apples", "coffee"],
  },
  packing: {
    kind: "simple",
    icon: "luggage",
    color: "sky",
    items: ["passport", "charger", "sunscreen", "swimsuit"],
  },
  home: {
    kind: "kanban",
    icon: "wrench",
    color: "blue",
    items: ["plan_week", "fix_shelf", "call_plumber"],
  },
  counts: { kind: "stepper", icon: "heart", color: "orange", items: ["water", "pages", "walks"] },
  expenses: {
    kind: "calculator",
    icon: "house",
    color: "teal",
    items: ["groceries", "dinner", "gas"],
  },
} as const satisfies Record<
  StarterListName,
  { kind: ListKind; icon: ListIcon; color: ListColor; items: readonly StarterItem[] }
>;

export function isStarterList(option: string): option is StarterListName {
  return Object.hasOwn(starterLists, option);
}

export const answerIcons = {
  just_me: "user",
  household: "houseHeart",
  friends_or_team: "users",
  scattered: "stickyNote",
  forgetting: "basket",
  losing_count: "tally",
  costs_by_hand: "calculator",
  nagging_apps: "bellOff",
  who_does_what: "userSearch",
} as const satisfies Record<SharedWith | InTheWay, string>;

export function hasAnswerIcon(option: string): option is keyof typeof answerIcons {
  return Object.hasOwn(answerIcons, option);
}

export function firstListName(
  answers: Partial<Pick<TastikOnboardingAnswers, "lists_most">>,
): StarterListName {
  return answers.lists_most?.[0] ?? "groceries";
}

export function starterList(answers: Pick<TastikOnboardingAnswers, "lists_most" | "shares_with">) {
  const name = firstListName(answers);
  const sharedWith = answers.shares_with[0] ?? "just_me";
  const { kind, icon, color, items } = starterLists[name];
  return {
    name,
    kind,
    icon,
    color,
    sharedWith,
    items: items.map((item) => ({ item, ...starterItems[item] })),
  };
}
export type StarterList = ReturnType<typeof starterList>;
