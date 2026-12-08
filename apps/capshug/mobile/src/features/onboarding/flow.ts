import { defineOnboarding, foundUsQuestion } from "@quintal/onboarding/contracts";

export const firstRunFlow = defineOnboarding({
  id: "capshug_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "question", id: "for_whom", choice: "one", options: ["me", "someone"] },
    { kind: "form", id: "medicine" },
    { kind: "form", id: "how_often" },
    { kind: "form", id: "times" },
    { kind: "form", id: "stock", optional: true },
    { kind: "demo", id: "take" },
    {
      kind: "question",
      id: "trouble",
      choice: "many",
      options: ["forgetting", "unsure", "stock", "times", "caring"],
    },
    foundUsQuestion,
    { kind: "progress", id: "preparing", milliseconds: 2400 },
    { kind: "reveal", id: "reveal" },
    { kind: "account", id: "save_plan" },
    { kind: "paywall", id: "paywall" },
  ],
});

export type FirstRunFlow = typeof firstRunFlow;

export type FirstRunStep = FirstRunFlow["steps"][number]["id"];
