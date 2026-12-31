import {
  openings,
  type NotificationPermission,
  type OpeningNotifications,
} from "./notifications.ts";

export function localNotifications<Push>() {
  let status: NotificationPermission = "undetermined";
  const opens = openings<Push>();
  const notifications: OpeningNotifications<Push> = {
    permission: async () => status,
    async requestPermission() {
      status = "granted";
      return status;
    },
    getPushToken: async () => (status === "granted" ? "ExponentPushToken[local-phone]" : null),
    async openSystemSettings() {},
    onOpen: opens.add,
  };
  return { notifications, tap: opens.emit };
}
