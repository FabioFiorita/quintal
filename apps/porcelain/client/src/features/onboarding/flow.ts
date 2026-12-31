import type { Translate } from "@porcelain/i18n";
import {
  defineOnboarding,
  foundUsQuestion,
  type OnboardingAnswers,
} from "@quintal/onboarding/contracts";

export const porcelainOnboarding = defineOnboarding({
  id: "porcelain_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    {
      kind: "question",
      id: "agents",
      choice: "many",
      options: ["claude_code", "codex", "t3_code", "another"],
    },
    { kind: "demo", id: "try_review" },
    {
      kind: "question",
      id: "gets_in_way",
      choice: "many",
      min: 0,
      options: ["too_much_code", "is_it_true", "away", "copying", "losing_place"],
    },
    foundUsQuestion,
    { kind: "reveal", id: "how_it_goes" },
    { kind: "account", id: "save_reviews" },
    { kind: "confirm", id: "confirm_email" },
  ],
});

export type PorcelainOnboarding = typeof porcelainOnboarding;
export type FirstRunAnswers = Partial<OnboardingAnswers<PorcelainOnboarding>>;

const agentNames = { claude_code: "Claude Code", codex: "Codex", t3_code: "T3 Code" } as const;

export const firstRunAgents = agentNames;

export function agentName(t: Translate, { agents = [] }: FirstRunAnswers) {
  const [first, ...others] = agents;
  return first === undefined || first === "another" || others.length > 0
    ? t("send.agent")
    : agentNames[first];
}
