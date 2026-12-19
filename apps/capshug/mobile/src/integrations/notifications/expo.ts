import { cancelAllAlarms, hasScheduledAlarms } from "@quintal/apple/mobile";
import * as ExpoNotifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { doseVerbs } from "@capshug/contracts";
import { Linking, Platform } from "react-native";
import {
  actionResponse,
  categoryActions,
  listeners,
  openedPush,
  openings,
  reminderCategories,
  remindsOfAny,
  resolvedDoses,
  type ActionResponse,
  type CriticalAlerts,
  type NotificationPermission,
  type Notifications,
} from "./notifications.ts";

export interface DeviceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const backgroundTask = "capshug-reminders";
const deviceIdKey = "capshug-device-id";
const oldAppClearedKey = "capshug-old-app-reminders-cleared";
const criticalAskedKey = "capshug-critical-alerts-asked";
const reminderChannel = "default";
const noProjectId = "ERR_NOTIFICATIONS_NO_EXPERIENCE_ID";

function permissionOf({ status }: { status: string }): NotificationPermission {
  return status === "granted" || status === "denied" ? status : "undetermined";
}

function criticalOf(
  permissions: { ios?: { allowsCriticalAlerts: boolean | null } },
  asked: boolean,
): CriticalAlerts {
  if (permissions.ios?.allowsCriticalAlerts === true) return "on";
  return asked ? "off" : "not_asked";
}

function dataOf(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null || !("data" in payload)) return undefined;
  const { data } = payload;
  if (typeof data !== "object" || data === null || !("dataString" in data)) return data;
  try {
    return typeof data.dataString === "string" ? JSON.parse(data.dataString) : undefined;
  } catch {
    return undefined;
  }
}

function isResponse(payload: unknown): payload is ExpoNotifications.NotificationResponse {
  return typeof payload === "object" && payload !== null && "actionIdentifier" in payload;
}

export function createExpoNotifications({
  storage,
  newId,
  criticalAlerts,
}: {
  storage: DeviceStorage;
  newId: () => string;
  criticalAlerts: boolean;
}): Notifications {
  const actions = listeners<ActionResponse>();
  const clears = listeners<readonly string[]>();
  const opens = openings();
  const handled = new Set<string>();

  async function respond(response: ExpoNotifications.NotificationResponse) {
    const key = `${response.notification.request.identifier}:${response.actionIdentifier}`;
    if (handled.has(key)) return;
    handled.add(key);
    const { content } = response.notification.request;
    const data = "data" in content ? content.data : dataOf({ data: content });
    const reminder = actionResponse(response.actionIdentifier, data);
    if (reminder) await actions.emit(reminder);
    const opened = openedPush(response.actionIdentifier, data);
    if (opened) await opens.emit(opened);
  }

  function respondToLaunch() {
    const last = ExpoNotifications.getLastNotificationResponse();
    if (!last) return;
    ExpoNotifications.clearLastNotificationResponse();
    void respond(last);
  }

  async function received(data: unknown) {
    const doseIds = resolvedDoses(data);
    if (doseIds) await clears.emit(doseIds);
  }

  ExpoNotifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const show = resolvedDoses(request.content.data) === null;
      return {
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: show,
        shouldSetBadge: false,
      };
    },
  });
  ExpoNotifications.addNotificationReceivedListener(
    ({ request }) => void received(request.content.data),
  );
  ExpoNotifications.addNotificationResponseReceivedListener((response) => void respond(response));
  TaskManager.defineTask(backgroundTask, async ({ data }) => {
    if (isResponse(data)) await respond(data);
    else await received(dataOf(data));
  });
  void ExpoNotifications.registerTaskAsync(backgroundTask).catch(() => {});

  return {
    permission: async () => permissionOf(await ExpoNotifications.getPermissionsAsync()),
    requestPermission: async () =>
      permissionOf(
        await ExpoNotifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        }),
      ),
    async criticalAlerts(): Promise<CriticalAlerts> {
      if (!criticalAlerts || Platform.OS !== "ios") return "unsupported";
      return criticalOf(
        await ExpoNotifications.getPermissionsAsync(),
        (await storage.getItem(criticalAskedKey)) !== null,
      );
    },
    async requestCriticalAlerts(): Promise<CriticalAlerts> {
      if (!criticalAlerts || Platform.OS !== "ios") return "unsupported";
      const answer = await ExpoNotifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false, allowCriticalAlerts: true },
      });
      await storage.setItem(criticalAskedKey, "yes");
      return criticalOf(answer, true);
    },
    async deviceId() {
      const saved = await storage.getItem(deviceIdKey);
      if (saved) return saved;
      const made = newId();
      await storage.setItem(deviceIdKey, made);
      return made;
    },
    async getPushToken() {
      if (permissionOf(await ExpoNotifications.getPermissionsAsync()) !== "granted") return null;
      try {
        return (await ExpoNotifications.getExpoPushTokenAsync()).data;
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === noProjectId) return null;
        throw error;
      }
    },
    async registerCategories(labels) {
      if (Platform.OS === "android") {
        await ExpoNotifications.setNotificationChannelAsync(reminderChannel, {
          name: labels.channel,
          importance: ExpoNotifications.AndroidImportance.HIGH,
        });
      }
      for (const verb of doseVerbs) {
        await ExpoNotifications.setNotificationCategoryAsync(
          reminderCategories[verb],
          categoryActions(labels, verb).map(({ id, label }) => ({
            identifier: id,
            buttonTitle: label,
            options: { opensAppToForeground: false },
          })),
        );
      }
    },
    onActionResponse(listener) {
      const stop = actions.add(listener);
      respondToLaunch();
      return stop;
    },
    onOpen(listener) {
      const stop = opens.add(listener);
      respondToLaunch();
      return stop;
    },
    onSilentClear: clears.add,
    async dismissNotifications(doseIds) {
      const shown = await ExpoNotifications.getPresentedNotificationsAsync();
      await Promise.all(
        shown
          .filter(({ request }) => remindsOfAny(request.content.data, doseIds))
          .map(({ request }) => ExpoNotifications.dismissNotificationAsync(request.identifier)),
      );
    },
    async showNotice({ title, body }) {
      await ExpoNotifications.scheduleNotificationAsync({
        content: { title, body },
        trigger: { channelId: reminderChannel },
      });
    },
    async hasOldAppReminders() {
      if (Platform.OS !== "ios" || (await storage.getItem(oldAppClearedKey))) return false;
      if ((await ExpoNotifications.getAllScheduledNotificationsAsync()).length > 0) return true;
      if (await hasScheduledAlarms()) return true;
      await storage.setItem(oldAppClearedKey, "true");
      return false;
    },
    async clearOldAppReminders() {
      if (Platform.OS !== "ios" || (await storage.getItem(oldAppClearedKey))) return;
      await cancelAllAlarms();
      await ExpoNotifications.cancelAllScheduledNotificationsAsync();
      await storage.setItem(oldAppClearedKey, "true");
    },
    openSystemSettings: () => Linking.openSettings(),
  };
}
