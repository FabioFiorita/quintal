import { useIntegrations } from "../../../integrations/provider.ts";
import { TabStack, useLanguage } from "../../../ui/index.ts";

export default function TodayLayout() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  return (
    <TabStack
      screen="index"
      title={t("today.title")}
      onFocus={() => analytics.screenViewed({ screen: "today", locale })}
    />
  );
}
