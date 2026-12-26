import { Stack } from "expo-router";
import { useScreenViewed } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export const unstable_settings = { anchor: "reports" };

export default function ReportsLayout() {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  return (
    <TabStack screen="reports" title={t("reports.title")} onFocus={viewed("reports")}>
      <Stack.Screen
        name="rhythm/[milestone]"
        options={{ title: "", headerLargeTitleEnabled: false }}
        listeners={{ focus: viewed("rhythm-chapter") }}
      />
      <Stack.Screen
        name="rhythm/months/[month]"
        options={{ title: "", headerLargeTitleEnabled: false }}
        listeners={{ focus: viewed("rhythm-month") }}
      />
    </TabStack>
  );
}
