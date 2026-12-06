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
    />
  );
}
