import { doseReminderAt, type Medicine } from "@capshug/contracts";
import { Button, Notice, Text, useLanguage } from "../../ui/index.ts";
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
  const reminded = medicines.flatMap(({ status, nextDoseAt }) =>
    status === "active" && nextDoseAt !== null ? [nextDoseAt] : [],
  );
  if (old.isError) return <Button label={t("app.retry")} onPress={() => void old.refetch()} />;
  if (old.data)
    return (
      <ReminderHandoff scheduled={reminded.some((at) => doseReminderAt(at, stopsAt) !== "none")} />
    );
  if (status !== "denied" || reminded.length === 0) return null;
  return (
    <Notice
      title={t("reminders.off")}
      actions={
        <Button label={t("notifications.openSettings")} onPress={() => void openSettings()} />
      }
    >
      <Text variant="quiet">{t("reminders.offBody")}</Text>
    </Notice>
  );
}
