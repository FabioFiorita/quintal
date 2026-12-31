import {
  useMedicines,
  useReminderPreferences,
  useUpdateReminderPreferences,
} from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import type { NotificationPermission } from "@quintal/integrations/notifications";
import { View } from "react-native";
import type { CriticalAlerts } from "../../integrations/notifications/notifications.ts";
import {
  ActionRow,
  InfoRow,
  LinkRow,
  Row,
  FormScreen,
  Rows,
  SwitchRow,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { useAlarmAccess, useCriticalAlerts, useNotificationPermission } from "./permission.ts";

export function RemindersScreen() {
  return (
    <FormScreen>
      <RemindersSection />
    </FormScreen>
  );
}

function permissionText(t: Translate, status: NotificationPermission) {
  if (status === "granted") return t("reminders.notificationsOn");
  if (status === "denied") return t("reminders.notificationsOff");
  return t("reminders.notificationsNotAsked");
}

export function remindersStatusText(t: Translate, status: NotificationPermission) {
  if (status === "granted") return t("reminders.statusOn");
  if (status === "denied") return t("reminders.statusOff");
  return t("reminders.statusNotAsked");
}

function criticalText(t: Translate, status: Exclude<CriticalAlerts, "unsupported">) {
  if (status === "on") return t("reminders.criticalAlertsOn");
  if (status === "off") return t("reminders.criticalAlertsOff");
  return t("reminders.criticalAlertsNotAsked");
}

function CriticalAlertsRows() {
  const { t } = useLanguage();
  const critical = useCriticalAlerts();
  const chosen = useMedicines().data?.some(
    ({ alert, status }) => alert === "critical" && status !== "archived",
  );
  if (!chosen || critical.status === undefined || critical.status === "unsupported") return null;
  return (
    <>
      <InfoRow label={t("reminders.criticalAlerts")} value={criticalText(t, critical.status)} />
      {critical.status === "not_asked" ? (
        <ActionRow label={t("reminders.allowCriticalAlerts")} onPress={() => void critical.ask()} />
      ) : null}
      {critical.status === "off" ? (
        <LinkRow label={t("reminders.openSettings")} onPress={() => void critical.openSettings()} />
      ) : null}
    </>
  );
}

function AlarmsRows() {
  const { t } = useLanguage();
  const access = useAlarmAccess();
  const chosen = useMedicines().data?.some(
    ({ alert, status }) => alert === "alarm" && status !== "archived",
  );
  if (!chosen || (access.status !== "not_asked" && access.status !== "allowed")) return null;
  return (
    <>
      <InfoRow
        label={t("reminders.alarms")}
        value={
          access.status === "allowed" ? t("reminders.alarmsOn") : t("reminders.alarmsNotAsked")
        }
      />
      {access.status === "not_asked" ? (
        <ActionRow label={t("reminders.allowAlarms")} onPress={() => void access.ask()} />
      ) : null}
    </>
  );
}

function RemindersSection() {
  const { t } = useLanguage();
  const { status, ask, openSettings } = useNotificationPermission();
  const preferences = useReminderPreferences().data;
  const update = useUpdateReminderPreferences();
  if (status === undefined && preferences === undefined) return null;
  return (
    <Rows>
      {status === undefined ? null : (
        <InfoRow label={t("reminders.notifications")} value={permissionText(t, status)} />
      )}
      {status === "undetermined" ? (
        <ActionRow label={t("reminders.turnOn")} onPress={() => void ask()} />
      ) : null}
      {status === "denied" ? (
        <LinkRow label={t("reminders.openSettings")} onPress={() => void openSettings()} />
      ) : null}
      {status === "granted" ? <CriticalAlertsRows /> : null}
      <AlarmsRows />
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
      {preferences ? (
        <Row>
          <View className="flex-1">
            <SwitchRow
              label={t("reminders.progressNotifications")}
              value={preferences.progressNotifications}
              onChange={(progressNotifications) => update.mutate({ progressNotifications })}
            />
          </View>
        </Row>
      ) : null}
      {update.isError ? (
        <Row>
          <View className="flex-1 py-2">
            <Text variant="error">
              {t(
                update.variables?.progressNotifications === undefined
                  ? "reminders.lowStockAlertsFailed"
                  : "reminders.progressNotificationsFailed",
              )}
            </Text>
          </View>
        </Row>
      ) : null}
    </Rows>
  );
}
