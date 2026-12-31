import {
  openings,
  type NotificationPermission,
  type OpeningNotifications,
} from "./notifications.ts";

export interface LocalNotificationsOptions {
  permission?: NotificationPermission;
  answer?: Exclude<NotificationPermission, "undetermined">;
  pushToken?: string;
}

export function localNotifications<Push>({
  permission = "undetermined",
  answer = "granted",
  pushToken = "ExponentPushToken[local-phone]",
}: LocalNotificationsOptions = {}) {
  let status = permission;
  let settingsOpened = 0;
  const opens = openings<Push>();
  const notifications: OpeningNotifications<Push> = {
    permission: async () => status,
    async requestPermission() {
      if (status === "undetermined") status = answer;
      return status;
    },
    getPushToken: async () => (status === "granted" ? pushToken : null),
    async openSystemSettings() {
      settingsOpened += 1;
    },
    onOpen: opens.add,
  };
  return { notifications, tap: opens.emit, settingsOpened: () => settingsOpened };
}
