import { SettingsStack } from "@quintal/auth/mobile";
import { useAccountScreenProduct } from "../../features/account/product.ts";
import { useIntegrations } from "../../integrations/provider.ts";
import { fontFamily } from "../../ui/font.ts";
import { useLanguage, useSheets, useStackOptions } from "../../ui/index.ts";

export const unstable_settings = { initialRouteName: "index" };

export default function SettingsLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const { sheet } = useSheets({ closeLabel: t("app.close") });
  return (
    <SettingsStack
      product={useAccountScreenProduct()}
      screenOptions={useStackOptions({ headingFont: fontFamily })}
      sheet={sheet}
      onFocus={() => analytics.screenViewed({ screen: "account", locale })}
      screens={[{ name: "assistants", title: t("account.assistants") }]}
    />
  );
}
