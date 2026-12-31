import type { Translate } from "@porcelain/i18n";

export const agents = ["claude_code", "codex", "t3_code", "another"] as const;
export type Agent = (typeof agents)[number];

export function agentChoices(t: Translate): readonly { value: Agent; label: string }[] {
  return [
    { value: "claude_code", label: "Claude Code" },
    { value: "codex", label: "Codex" },
    { value: "t3_code", label: "T3 Code" },
    { value: "another", label: t("onboarding.agents.another") },
  ];
}
