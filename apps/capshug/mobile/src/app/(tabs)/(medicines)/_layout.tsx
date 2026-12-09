import { medicinePageStackScreen } from "../../../features/medicine-page/stack-screen.tsx";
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
      {medicinePageStackScreen(() => analytics.screenViewed({ screen: "medicine", locale }))}
    </TabStack>
  );
}
