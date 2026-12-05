import { useIntegrations } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export default function HistoryLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  return (
    <TabStack
      screen="history"
      title={t("history.title")}
      onFocus={() => analytics.screenViewed({ screen: "history", locale })}
    />
  );
}
