import { SettingsStack } from "@quintal/auth/mobile";
import { useLanguage } from "../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function SettingsLayout() {
  const { t } = useLanguage();
  return (
    <SettingsStack
      screens={[
        { name: "computers", title: t("account.computers") },
        { name: "merged", title: t("settings.old") },
        { name: "agent", title: t("settings.agent") },
        { name: "look", title: t("settings.look") },
      ]}
    />
  );
}
