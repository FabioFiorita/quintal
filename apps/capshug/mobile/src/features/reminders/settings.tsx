import { useReminderPreferences, useUpdateReminderPreferences } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { View } from "react-native";
import type { NotificationPermission } from "../../integrations/notifications/notifications.ts";
import {
  ActionRow,
  InfoRow,
  LinkRow,
  Row,
  Rows,
  SwitchRow,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { useNotificationPermission } from "./permission.ts";

function permissionText(t: Translate, status: NotificationPermission) {
  if (status === "granted") return t("reminders.notificationsOn");
  if (status === "denied") return t("reminders.notificationsOff");
  return t("reminders.notificationsNotAsked");
}

export function RemindersSection() {
  const { t } = useLanguage();
  const { status, ask, openSettings } = useNotificationPermission();
  const preferences = useReminderPreferences().data;
  const update = useUpdateReminderPreferences();
  if (status === undefined && preferences === undefined) return null;
  return (
    <Rows title={t("reminders.title")}>
      {status === undefined ? null : (
        <InfoRow label={t("reminders.notifications")} value={permissionText(t, status)} />
      )}
      {status === "undetermined" ? (
        <ActionRow label={t("reminders.turnOn")} onPress={() => void ask()} />
      ) : null}
      {status === "denied" ? (
        <LinkRow label={t("reminders.openSettings")} onPress={() => void openSettings()} />
      ) : null}
      {preferences ? (
        <Row>
          <View className="flex-1">
            <SwitchRow
              label={t("reminders.lowStockAlerts")}
              value={preferences.lowStockAlerts}
              onChange={(lowStockAlerts) => update.mutate({ lowStockAlerts })}
            />
          </View>
        </Row>
      ) : null}
      {update.isError ? (
        <Row>
          <View className="flex-1 py-2">
            <Text variant="error">{t("reminders.lowStockAlertsFailed")}</Text>
          </View>
        </Row>
      ) : null}
    </Rows>
  );
}
