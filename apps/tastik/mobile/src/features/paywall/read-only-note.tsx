import { useLists, useSubscription } from "@tastik/client";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";

export function ReadOnlyNote() {
  const { t } = useLanguage();
  const router = useRouter();
  const subscription = useSubscription();
  const ownsAList = useLists().data?.some((list) => list.role === "owner") === true;
  if (subscription.data?.active !== false || !ownsAList) return null;
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <Text variant="quiet">{t("paywall.readOnly")}</Text>
      <Button
        label={t("paywall.subscribe")}
        kind="secondary"
        onPress={() => router.navigate("/subscribe")}
      />
    </View>
  );
}
