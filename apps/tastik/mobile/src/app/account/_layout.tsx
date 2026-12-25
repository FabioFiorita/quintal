import { SettingsStack } from "@quintal/auth/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function SettingsLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  return (
    <SettingsStack
      onFocus={() => analytics.screenViewed({ screen: "account", locale })}
      screens={[{ name: "assistants", title: t("account.assistants") }]}
    />
  );
}
