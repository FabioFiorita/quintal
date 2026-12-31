"use client";

import { translator, type Locale } from "@porcelain/i18n";
import { LanguageProvider, TryReview } from "@porcelain/web/try-review";
import { ChoiceChips } from "@quintal/landing/web";
import { useState } from "react";
import { analytics } from "../../integrations/startup.ts";
import { AgentIcon, TerminalIcon, WindowTerminalIcon } from "../../ui/icons.ts";
import { agentChoices, type Agent } from "./agents.ts";

const icons = {
  claude_code: TerminalIcon,
  codex: TerminalIcon,
  t3_code: WindowTerminalIcon,
  another: AgentIcon,
};

export function TryAReview({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const [agent, setAgent] = useState<Agent>("claude_code");
  return (
    <div className="grid content-start gap-4">
      <ChoiceChips
        label={t("onboarding.agents.title")}
        choices={agentChoices(t).map((choice) => ({ ...choice, icon: icons[choice.value] }))}
        value={agent}
        onChoose={(choice) => {
          setAgent(choice);
          analytics.record("hero_choice_chosen", { choice });
        }}
      />
      <p className="text-muted-foreground">{t("onboarding.try.lead")}</p>
      <LanguageProvider locale={locale}>
        <TryReview key={agent} answers={{ agents: [agent] }} />
      </LanguageProvider>
      <p className="text-sm text-muted-foreground">{t("try.unsaved")}</p>
    </div>
  );
}
