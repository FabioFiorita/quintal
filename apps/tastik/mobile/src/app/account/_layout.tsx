import { Stack } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { fontFamily } from "../../ui/font.ts";
import { useLanguage, useSheets, useStackOptions } from "../../ui/index.ts";

export const unstable_settings = { initialRouteName: "index" };

export default function AccountLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const screenOptions = useStackOptions({ headingFont: fontFamily });
  const { sheet } = useSheets({ closeLabel: t("app.close") });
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
      <Stack.Screen name="display-name" options={pushed(t("displayName.title"))} />
    </Stack>
  );
}
