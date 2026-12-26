import { medicinePageStackScreen } from "../../../features/medicine-page/stack-screen.tsx";
import { useScreenViewed } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export const unstable_settings = { anchor: "medicines" };

export default function MedicinesLayout() {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  return (
    <TabStack screen="medicines" title={t("medicines.title")} onFocus={viewed("medicines")}>
      {medicinePageStackScreen(viewed("medicine"))}
    </TabStack>
  );
}
