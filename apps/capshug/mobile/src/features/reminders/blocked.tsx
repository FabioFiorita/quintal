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
    <Notice
      title={t("reminders.off")}
      actions={<Button label={t("reminders.openSettings")} onPress={() => void openSettings()} />}
    >
      <Text variant="quiet">{t("reminders.offBody")}</Text>
    </Notice>
  );
}
