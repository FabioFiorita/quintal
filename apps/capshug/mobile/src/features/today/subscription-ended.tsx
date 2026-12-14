import { View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { openPaywall } from "../paywall/refusal.ts";

export function SubscriptionEnded({
  today,
  stopsOn,
  neverSubscribed,
}: {
  today: string;
  stopsOn: string | null;
  neverSubscribed: boolean;
}) {
  const { t, locale } = useLanguage();
  const date =
    stopsOn === null
      ? ""
      : new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(
          Date.parse(`${stopsOn}T00:00:00Z`),
        );
  const stopped = stopsOn !== null && stopsOn < today;
  const body =
    stopsOn === null
      ? t("paywall.endedChanges")
      : neverSubscribed
        ? stopped
          ? t("paywall.noPlanStopped")
          : t("paywall.noPlanBody", { date })
        : stopped
          ? t("paywall.endedStopped")
          : t("paywall.endedBody", { date });
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <View className="gap-1">
        <Text variant="label">{t(neverSubscribed ? "paywall.noPlan" : "paywall.ended")}</Text>
        <Text variant="quiet">{body}</Text>
      </View>
      <Button label={t("paywall.subscribe")} onPress={openPaywall} />
    </View>
  );
}
