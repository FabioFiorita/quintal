import { Stack } from "expo-router";
import { useIntegrations } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export default function MedicinesLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  return (
    <TabStack
      screen="medicines"
      title={t("medicines.title")}
      onFocus={() => analytics.screenViewed({ screen: "medicines", locale })}
    >
      <Stack.Screen
        name="medicines/[medicineId]"
        options={{ title: "", headerLargeTitle: false }}
        listeners={{ focus: () => analytics.screenViewed({ screen: "medicine", locale }) }}
      />
    </TabStack>
  );
}
