import { useSubscriptionManagement } from "@tastik/client";
import { View } from "react-native";
import { Text, useLanguage } from "../../ui/index.ts";

export function MadeListNote() {
  const { t } = useLanguage();
  const trial = useSubscriptionManagement().data?.trial;
  return (
    <View className="gap-2 rounded-2xl border border-border bg-card px-4 py-3">
      {trial === undefined ? null : (
        <Text>{trial ? t("onboarding.made.trial") : t("onboarding.made.subscribed")}</Text>
      )}
      <Text variant="quiet">{t("onboarding.made.smartAdd")}</Text>
    </View>
  );
}
