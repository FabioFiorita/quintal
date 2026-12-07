import {
  defineOnboarding,
  foundUsQuestion,
  type OnboardingAnswers,
} from "@quintal/onboarding/contracts";
import type { ListColor, ListIcon, ListKind } from "@tastik/contracts";

export const tastikOnboarding = defineOnboarding({
  id: "tastik_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "demo", id: "demo" },
    {
      kind: "question",
      id: "lists_most",
      choice: "one",
      options: ["groceries", "tasks", "counts", "expenses", "packing"],
    },
    {
      kind: "question",
      id: "shares_with",
      choice: "one",
      options: ["just_me", "partner_or_family", "small_team"],
    },
    foundUsQuestion,
    { kind: "progress", id: "setting_up", milliseconds: 2400 },
    { kind: "reveal", id: "starter_list" },
    { kind: "account", id: "save_list" },
    { kind: "paywall", id: "paywall" },
  ],
});

export type TastikOnboarding = typeof tastikOnboarding;
export type TastikOnboardingAnswers = OnboardingAnswers<TastikOnboarding>;
export type StarterListName = TastikOnboardingAnswers["lists_most"][number];
export type SharedWith = TastikOnboardingAnswers["shares_with"][number];

export const starterItems = {
  milk: {},
  bread: {},
  apples: {},
  coffee: {},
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
    kind: "simple",
    icon: "cart",
    color: "green",
    items: ["milk", "bread", "apples", "coffee"],
  },
  tasks: {
    kind: "kanban",
    icon: "briefcase",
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
  packing: {
    kind: "simple",
    icon: "luggage",
    color: "sky",
    items: ["passport", "charger", "sunscreen", "swimsuit"],
  },
} as const satisfies Record<
  StarterListName,
  { kind: ListKind; icon: ListIcon; color: ListColor; items: readonly StarterItem[] }
>;

export function starterList(answers: Pick<TastikOnboardingAnswers, "lists_most" | "shares_with">) {
  const name = answers.lists_most[0] ?? "groceries";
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
