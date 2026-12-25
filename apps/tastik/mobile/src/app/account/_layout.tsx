import { SettingsStack } from "@quintal/auth/mobile";
import { useScreenViewed } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function SettingsLayout() {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  return (
    <SettingsStack
      onFocus={viewed("account")}
      screens={[{ name: "assistants", title: t("account.assistants") }]}
    />
  );
}
