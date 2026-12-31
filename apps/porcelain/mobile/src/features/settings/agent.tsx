import { agentSteps } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { FormScreen, InfoRow, Rows } from "../../ui/index.ts";
import { Note } from "./titled.tsx";

export function AgentScreen() {
  const { t } = useLanguage();
  return (
    <FormScreen>
      <Note text={t("settings.agent.body")} />
      <Rows>
        {agentSteps.map((step) => (
          <InfoRow
            key={step}
            label={t(`settings.agent.${step}`)}
            detail={t(`settings.agent.${step}.body`)}
          />
        ))}
      </Rows>
    </FormScreen>
  );
}
