import { useIsOffline } from "@tastik/client";
import { View } from "react-native";
import { EmptyState, Text, useLanguage } from "../../ui/index.ts";

export function OfflineNote() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" className="rounded-2xl border border-border bg-card px-4 py-3">
      <Text variant="quiet">{t("offline.note")}</Text>
    </View>
  );
}

export function NotSavedYet() {
  const { t } = useLanguage();
  return (
    <View className="flex-1 bg-background px-4 pt-3">
      <EmptyState title={t("offline.notSaved")} />
    </View>
  );
}
