import { dayAndMonth } from "@quintal/i18n/days";
import { openPaywall } from "@quintal/subscriptions/mobile";
import { Button, Notice, Text, useLanguage } from "../../ui/index.ts";

export function SubscriptionEnded({
  today,
  stopsOn,
  neverSubscribed,
  overLimit,
}: {
  today: string;
  stopsOn: string | null;
  neverSubscribed: boolean;
  overLimit: boolean;
}) {
  const { t, locale } = useLanguage();
  const date = stopsOn === null ? "" : dayAndMonth(locale, stopsOn);
  const stopped = stopsOn !== null && stopsOn < today;
  const body = overLimit
    ? stopsOn === null
      ? t("paywall.archive")
      : stopped
        ? t("paywall.archiveStopped")
        : t("paywall.archiveBy", { date })
    : stopsOn === null
      ? t("paywall.endedChanges")
      : neverSubscribed
        ? stopped
          ? t("paywall.noPlanStopped")
          : t("paywall.noPlanBody", { date })
        : stopped
          ? t("paywall.endedStopped")
          : t("paywall.endedBody", { date });
  return (
    <Notice
      title={t(overLimit ? "paywall.basic" : neverSubscribed ? "paywall.noPlan" : "paywall.ended")}
      actions={<Button label={t("paywall.subscribe")} onPress={openPaywall} />}
    >
      <Text variant="quiet">{body}</Text>
      {overLimit ? <Text variant="quiet">{t("paywall.hadPro")}</Text> : null}
    </Notice>
  );
}
