import { agentSteps } from "@porcelain/client";
import { SettingsRow, SettingsSection } from "@quintal/ui/web";
import { useLanguage } from "@/language.tsx";
import { OldReviews } from "./old-reviews.tsx";

export function Reviews() {
  return (
    <>
      <OldReviews />
      <AgentSteps />
    </>
  );
}

function AgentSteps() {
  const { t } = useLanguage();
  return (
    <SettingsSection title={t("settings.agent")} note={t("settings.agent.body")}>
      {agentSteps.map((step, index) => (
        <SettingsRow
          key={step}
          icon={<span className="font-medium tabular-nums">{index + 1}</span>}
          title={t(`settings.agent.${step}`)}
          description={t(`settings.agent.${step}.body`)}
        />
      ))}
    </SettingsSection>
  );
}
