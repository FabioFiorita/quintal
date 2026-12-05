import { defineOnboarding, type OnboardingEvent } from "@quintal/onboarding/contracts";

export const firstRunFlow = defineOnboarding({
  id: "capshug_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "demo", id: "demo" },
    {
      kind: "question",
      id: "medicines",
      choice: "one",
      options: ["one_or_two", "three_to_five", "six_or_more", "caregiver"],
    },
    { kind: "question", id: "trouble", choice: "one", options: ["forgetting", "times", "stock"] },
    { kind: "progress", id: "preparing", milliseconds: 2400 },
    { kind: "reveal", id: "reveal" },
    { kind: "paywall", id: "paywall" },
  ],
});

export type FirstRunFlow = typeof firstRunFlow;

export function reachesPaywall(event: OnboardingEvent) {
  return event.event === "onboarding_step_viewed" && event.properties.kind === "paywall";
}
