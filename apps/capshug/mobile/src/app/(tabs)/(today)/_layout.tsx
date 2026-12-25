import { medicinePageStackScreen } from "../../../features/medicine-page/stack-screen.tsx";
import { useScreenViewed } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export default function TodayLayout() {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  return (
    <TabStack screen="index" title={t("today.title")} onFocus={viewed("today")}>
      {medicinePageStackScreen(viewed("medicine"))}
    </TabStack>
  );
}
