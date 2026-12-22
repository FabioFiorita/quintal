import { SettingsStack } from "@quintal/auth/mobile";
import { useAccountScreenProduct } from "../../features/account/product.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { headingFont } from "../../ui/font.ts";
import { useLanguage, useSheets, useStackOptions } from "../../ui/index.ts";

export const unstable_settings = { anchor: "index" };

export default function SettingsLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const { sheet } = useSheets({ closeLabel: t("medicines.close") });
  const viewed = (screen: "account" | "archived-medicines" | "privacy" | "terms") => () =>
    analytics.screenViewed({ screen, locale });
  return (
    <SettingsStack
      product={useAccountScreenProduct()}
      screenOptions={useStackOptions({ headingFont })}
      sheet={sheet}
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
