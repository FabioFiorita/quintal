import type { AlarmClock } from "@quintal/apple";
import { focusManager } from "@tanstack/react-query";
import { Alert } from "react-native";
import type { Notifications } from "../../integrations/notifications/notifications.ts";
import { keepAlarmsCurrent } from "./keep-current.ts";
import { switchedNotice } from "./switched.ts";

type StartOptions = Omit<
  Parameters<typeof keepAlarmsCurrent>[0],
  "preserveOld" | "clock" | "deviceId" | "appReturns" | "now" | "onSwitchedToNotifications"
> & { alarms: AlarmClock; notifications: Notifications };

export function startAlarms({ alarms, notifications, ...options }: StartOptions) {
  const keeping = keepAlarmsCurrent({
    ...options,
    clock: alarms,
    preserveOld: () => notifications.hasOldAppReminders(),
    onSwitchedToNotifications(names) {
      const { title, body } = switchedNotice(options.t, names);
      Alert.alert(title, body, [
        { text: options.t("medicines.close"), style: "cancel" },
        {
          text: options.t("reminders.openSettings"),
          onPress: () => void notifications.openSystemSettings(),
        },
      ]);
    },
    deviceId: () => notifications.deviceId(),
    appReturns: (onReturn) =>
      focusManager.subscribe((focused) => {
        if (focused) onReturn();
      }),
  });
  notifications.onSilentClear((doseIds) =>
    keeping
      .resolved(doseIds)
      .catch((error: unknown) => options.reporting.report(error, { where: "app", fatal: false })),
  );
}
