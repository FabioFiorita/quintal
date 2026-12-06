import { Stack } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { headingFont } from "../../ui/font.ts";
import { useLanguage, useSheets, useStackOptions } from "../../ui/index.ts";

export const unstable_settings = { initialRouteName: "index" };

export default function AccountLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const screenOptions = useStackOptions({ headingFont });
  const { sheet } = useSheets({ closeLabel: t("medicines.close") });
  const first = { ...sheet(t("account.title")), presentation: "card" as const };
  const pushed = (title: string) => ({ ...first, title, headerLeft: undefined });
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen
        name="index"
        options={first}
        listeners={{ focus: () => analytics.screenViewed({ screen: "account", locale }) }}
      />
      <Stack.Screen name="two-step" options={pushed(t("twoStep.title"))} />
      <Stack.Screen
        name="archived"
        options={pushed(t("archived.title"))}
        listeners={{
          focus: () => analytics.screenViewed({ screen: "archived-medicines", locale }),
        }}
      />
      <Stack.Screen
        name="privacy"
        options={pushed(t("privacy.title"))}
        listeners={{ focus: () => analytics.screenViewed({ screen: "privacy", locale }) }}
      />
      <Stack.Screen
        name="terms"
        options={pushed(t("terms.title"))}
        listeners={{ focus: () => analytics.screenViewed({ screen: "terms", locale }) }}
      />
    </Stack>
  );
}
