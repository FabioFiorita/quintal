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
      screens={[
        { name: "computers", title: t("account.computers") },
        { name: "notifications", title: t("notifications.title") },
        { name: "projects", title: t("sidebar.projects") },
        { name: "project", title: t("settings.project") },
        { name: "merged", title: t("settings.old") },
        { name: "usage", title: t("settings.usage") },
        { name: "agent", title: t("settings.agent") },
        { name: "look", title: t("settings.look") },
      ]}
    />
  );
}
