import { useAiChoice } from "@quintal/ai/client";
import { Switch } from "@quintal/ui/shadcn/switch";
import { SettingsGroup, SettingsRow } from "@quintal/ui/web";
import { useId } from "react";
import { useLanguage } from "../../language.tsx";
import { SparklesIcon } from "../../ui/icons.ts";
import { useWorkspace } from "../workspace/dialogs.ts";

export function AiFeatures() {
  const { t } = useLanguage();
  const { aiChoice } = useWorkspace();
  const choice = useAiChoice(aiChoice);
  const switchId = useId();
  if (choice === undefined) return null;
  return (
    <SettingsGroup>
      <SettingsRow
        icon={<SparklesIcon />}
        title={<label htmlFor={switchId}>{t("account.aiFeatures")}</label>}
        description={t("account.aiFeaturesDetail")}
        action={
          <Switch
            id={switchId}
            checked={choice.enabled}
            onCheckedChange={(enabled) => void aiChoice.setEnabled(enabled)}
          />
        }
      />
    </SettingsGroup>
  );
}
