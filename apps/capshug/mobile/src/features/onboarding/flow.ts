import { defineOnboarding, foundUsQuestion } from "@quintal/onboarding/contracts";

export const firstRunFlow = defineOnboarding({
  id: "capshug_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "form", id: "for_whom" },
    { kind: "form", id: "medicine" },
    { kind: "form", id: "how_often" },
    { kind: "form", id: "times" },
    { kind: "form", id: "stock" },
    { kind: "demo", id: "take" },
    {
      kind: "question",
      id: "trouble",
      choice: "many",
      options: ["forgetting", "unsure", "stock", "times"],
    },
    foundUsQuestion,
    { kind: "reveal", id: "reveal" },
    { kind: "account", id: "save_plan" },
    { kind: "confirm", id: "confirm_email" },
    { kind: "paywall", id: "paywall" },
  ],
});

export type FirstRunFlow = typeof firstRunFlow;

export type FirstRunStep = FirstRunFlow["steps"][number]["id"];
