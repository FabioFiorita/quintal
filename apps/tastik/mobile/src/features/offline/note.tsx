import { useIsOffline } from "@tastik/client";
import { View } from "react-native";
import { EmptyState, OfflineNote as Note, useLanguage } from "../../ui/index.ts";

export function OfflineNote() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  if (!offline) return null;
  return <Note>{t("offline.note")}</Note>;
}

export function NotSavedYet() {
  const { t } = useLanguage();
  return (
    <View className="flex-1 bg-background px-4 pt-3">
      <EmptyState title={t("offline.notSaved")} />
    </View>
  );
}
