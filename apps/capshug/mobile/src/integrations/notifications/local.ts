import { doseCategories, doseVerbs, type PushData } from "@capshug/contracts";
import {
  actionResponse,
  categoryActions,
  listeners,
  remindsOfAny,
  resolvedDoses,
  type ActionResponse,
  type CategoryAction,
  type Notice,
  type NotificationPermission,
  type Notifications,
} from "./notifications.ts";

export interface LocalNotificationsOptions {
  permission?: NotificationPermission;
  answer?: Exclude<NotificationPermission, "undetermined">;
  pushToken?: string;
  deviceId?: string;
}

export interface DeliveredNotification {
  id: string;
  data: PushData;
}

export function createLocalNotifications({
  permission = "undetermined",
  answer = "granted",
  pushToken = "ExponentPushToken[local-phone]",
  deviceId = "0f0e0d0c-0b0a-4908-8706-050403020100",
}: LocalNotificationsOptions = {}) {
  let status = permission;
  let delivered: DeliveredNotification[] = [];
  let categories = new Map<string, CategoryAction[]>();
  let channel: string | null = null;
  let requests = 0;
  let settingsOpened = 0;
  let sent = 0;
  let scheduled: string[] = [];
  const notices: Notice[] = [];
  const actions = listeners<ActionResponse>();
  const clears = listeners<readonly string[]>();

  const notifications: Notifications = {
    permission: async () => status,
    async requestPermission() {
      requests += 1;
      if (status === "undetermined") status = answer;
      return status;
    },
    deviceId: async () => deviceId,
    getPushToken: async () => (status === "granted" ? pushToken : null),
    async registerCategories(labels) {
      channel = labels.channel;
      categories = new Map(
        doseVerbs.map((verb) => [doseCategories[verb], categoryActions(labels, verb)]),
      );
    },
    onActionResponse: actions.add,
    onSilentClear: clears.add,
    async dismissNotifications(doseIds) {
      delivered = delivered.filter(({ data }) => !remindsOfAny(data, doseIds));
    },
    async showNotice(notice) {
      notices.push(notice);
    },
    async clearOldAppReminders() {
      scheduled = [];
    },
    async openSystemSettings() {
      settingsOpened += 1;
    },
  };

  return {
    notifications,
    setPermission(next: NotificationPermission) {
      status = next;
    },
    deliver(data: PushData) {
      sent += 1;
      const id = `local-notification-${sent}`;
      delivered.push({ id, data });
      return id;
    },
    async respond(actionId: string, data: PushData) {
      const response = actionResponse(actionId, data);
      if (response) await actions.emit(response);
    },
    async silentPush(data: PushData) {
      const doseIds = resolvedDoses(data);
      if (doseIds) await clears.emit(doseIds);
    },
    leftByOldApp(ids: readonly string[]) {
      scheduled.push(...ids);
    },
    scheduled: (): readonly string[] => [...scheduled],
    notices: (): readonly Notice[] => [...notices],
    delivered: (): readonly DeliveredNotification[] => [...delivered],
    categories: (category: string): readonly CategoryAction[] => [
      ...(categories.get(category) ?? []),
    ],
    channel: () => channel,
    permissionRequests: () => requests,
    settingsOpened: () => settingsOpened,
  };
}

export type LocalNotifications = ReturnType<typeof createLocalNotifications>;
