import { Stack } from "expo-router";
import { useIntegrations } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export default function ReportsLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  return (
    <TabStack
      screen="reports"
      title={t("reports.title")}
      onFocus={() => analytics.screenViewed({ screen: "reports", locale })}
    >
      <Stack.Screen
        name="rhythm/[milestone]"
        options={{ title: "", headerLargeTitleEnabled: false }}
        listeners={{ focus: () => analytics.screenViewed({ screen: "rhythm-chapter", locale }) }}
      />
      <Stack.Screen
        name="rhythm/months/[month]"
        options={{ title: "", headerLargeTitleEnabled: false }}
        listeners={{ focus: () => analytics.screenViewed({ screen: "rhythm-month", locale }) }}
      />
    </TabStack>
  );
}
