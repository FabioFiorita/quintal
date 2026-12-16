import { doseReminderAt, type Medicine } from "@capshug/contracts";
import { View } from "react-native";
import { Button, Text, useLanguage } from "../../ui/index.ts";
import { useOldReminders } from "./old-reminders.ts";
import { ReminderHandoff } from "./handoff.tsx";
import { useNotificationPermission } from "./permission.ts";

export function RemindersBlocked({
  medicines,
  stopsAt,
}: {
  medicines: readonly Medicine[];
  stopsAt: string | null;
}) {
  const { t } = useLanguage();
  const { status, openSettings } = useNotificationPermission();
  const old = useOldReminders();
  if (old.isError) return <Button label={t("app.retry")} onPress={() => void old.refetch()} />;
  if (old.data)
    return (
      <ReminderHandoff
        scheduled={medicines.some(
          ({ status, nextDoseAt }) =>
            status === "active" &&
            nextDoseAt !== null &&
            doseReminderAt(nextDoseAt, stopsAt) !== "none",
        )}
      />
    );
  const reminded = medicines.some(
    ({ status: state, nextDoseAt }) => state === "active" && nextDoseAt !== null,
  );
  if (status !== "denied" || !reminded) return null;
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <View className="gap-1">
        <Text variant="label">{t("reminders.off")}</Text>
        <Text variant="quiet">{t("reminders.offBody")}</Text>
      </View>
      <Button label={t("reminders.openSettings")} onPress={() => void openSettings()} />
    </View>
  );
}
