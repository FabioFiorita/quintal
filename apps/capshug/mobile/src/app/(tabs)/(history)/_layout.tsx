import { useScreenViewed } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export default function HistoryLayout() {
  const { t } = useLanguage();
  const viewed = useScreenViewed();
  return <TabStack screen="history" title={t("history.title")} onFocus={viewed("history")} />;
}
