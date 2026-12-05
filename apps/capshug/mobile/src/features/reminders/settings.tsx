import { useReminderPreferences, useUpdateReminderPreferences } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { View } from "react-native";
import type { NotificationPermission } from "../../integrations/notifications/notifications.ts";
import { Button, SwitchRow, Text, useLanguage } from "../../ui/index.ts";
import { useNotificationPermission } from "./permission.ts";

function permissionText(t: Translate, status: NotificationPermission) {
  if (status === "granted") return t("reminders.notificationsOn");
  if (status === "denied") return t("reminders.notificationsOff");
  return t("reminders.notificationsNotAsked");
}

function NotificationsRow() {
  const { t } = useLanguage();
  const { status, ask, openSettings } = useNotificationPermission();
  if (status === undefined) return null;
  return (
    <>
      <View className="min-h-12 flex-row items-center justify-between gap-3">
        <Text>{t("reminders.notifications")}</Text>
        <Text variant="quiet">{permissionText(t, status)}</Text>
      </View>
      {status === "undetermined" ? (
        <Button kind="secondary" label={t("reminders.turnOn")} onPress={() => void ask()} />
      ) : null}
      {status === "denied" ? (
        <Button
          kind="secondary"
          label={t("reminders.openSettings")}
          onPress={() => void openSettings()}
        />
      ) : null}
    </>
  );
}

function LowStockAlertsRow() {
  const { t } = useLanguage();
  const preferences = useReminderPreferences();
  const update = useUpdateReminderPreferences();
  if (!preferences.data) return null;
  const on = update.isPending
    ? (update.variables.lowStockAlerts ?? preferences.data.lowStockAlerts)
    : preferences.data.lowStockAlerts;
  return (
    <>
      <SwitchRow
        label={t("reminders.lowStockAlerts")}
        value={on}
        onChange={(lowStockAlerts) => update.mutate({ lowStockAlerts })}
      />
      {update.isError ? <Text variant="error">{t("reminders.lowStockAlertsFailed")}</Text> : null}
    </>
  );
}

export function RemindersSection() {
  const { t } = useLanguage();
  return (
    <View className="gap-3">
      <Text variant="heading">{t("reminders.title")}</Text>
      <NotificationsRow />
      <LowStockAlertsRow />
    </View>
  );
}
