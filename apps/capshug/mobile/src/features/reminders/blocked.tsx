import { doseReminderAt, type Medicine } from "@capshug/contracts";
import { Button, Notice, Text, useLanguage } from "../../ui/index.ts";
import { useOldReminders } from "./old-reminders.ts";
import { ReminderHandoff } from "./handoff.tsx";
import { useAskForReminders, useNotificationPermission } from "./permission.ts";

export function RemindersBlocked({
  medicines,
  stopsAt,
}: {
  medicines: readonly Medicine[];
  stopsAt: string | null;
}) {
  const { t } = useLanguage();
  const { status, openSettings } = useNotificationPermission();
  const askForReminders = useAskForReminders();
  const old = useOldReminders();
  const reminded = medicines.filter(
    ({ status, nextDoseAt }) => status === "active" && nextDoseAt !== null,
  );
  if (old.isError) return <Button label={t("app.retry")} onPress={() => void old.refetch()} />;
  if (old.data)
    return (
      <ReminderHandoff
        scheduled={reminded.some(
          ({ nextDoseAt }) => nextDoseAt !== null && doseReminderAt(nextDoseAt, stopsAt) !== "none",
        )}
      />
    );
  if (status === undefined || status === "granted" || reminded.length === 0) return null;
  const blocked = status === "denied";
  return (
    <Notice
      title={t("reminders.off")}
      actions={
        blocked ? (
          <Button label={t("notifications.openSettings")} onPress={() => void openSettings()} />
        ) : (
          <Button
            label={t("notifications.turnOn")}
            onPress={() => void askForReminders(reminded)}
          />
        )
      }
    >
      {blocked ? <Text variant="quiet">{t("reminders.offBody")}</Text> : null}
    </Notice>
  );
}
