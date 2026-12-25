import { SettingsStack } from "@quintal/auth/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function SettingsLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const viewed = (screen: "account" | "archived-medicines" | "privacy" | "terms") => () =>
    analytics.screenViewed({ screen, locale });
  return (
    <SettingsStack
      onFocus={viewed("account")}
      screens={[
        { name: "reminders", title: t("reminders.title") },
        { name: "people/index", title: t("people.title") },
        { name: "people/new", title: t("people.new") },
        { name: "people/[personId]", title: t("people.title") },
        { name: "archived", title: t("archived.title"), onFocus: viewed("archived-medicines") },
        { name: "privacy", title: t("privacy.title"), onFocus: viewed("privacy") },
        { name: "terms", title: t("terms.title"), onFocus: viewed("terms") },
      ]}
    />
  );
}
