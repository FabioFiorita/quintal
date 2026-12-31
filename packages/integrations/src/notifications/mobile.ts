import * as ExpoNotifications from "expo-notifications";
import { Linking } from "react-native";
import {
  openedPush,
  openings,
  type NotificationPermission,
  type OpeningNotifications,
  type PhoneNotifications,
  type ReadPush,
} from "./notifications.ts";

const noProjectId = "ERR_NOTIFICATIONS_NO_EXPERIENCE_ID";

function permissionOf({ status }: { status: string }): NotificationPermission {
  return status === "granted" || status === "denied" ? status : "undetermined";
}

export function pushDataOf(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null || !("data" in payload)) return undefined;
  const { data } = payload;
  if (typeof data !== "object" || data === null || !("dataString" in data)) return data;
  try {
    return typeof data.dataString === "string" ? JSON.parse(data.dataString) : undefined;
  } catch {
    return undefined;
  }
}

export const phoneNotifications: PhoneNotifications = {
  async permission() {
    const answer = await ExpoNotifications.getPermissionsAsync();
    const androidNeverAsked = answer.status === "denied" && answer.canAskAgain;
    return androidNeverAsked ? "undetermined" : permissionOf(answer);
  },
  requestPermission: async () =>
    permissionOf(
      await ExpoNotifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    ),
  async getPushToken() {
    if (permissionOf(await ExpoNotifications.getPermissionsAsync()) !== "granted") return null;
    try {
      return (await ExpoNotifications.getExpoPushTokenAsync()).data;
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === noProjectId) return null;
      throw error;
    }
  },
  openSystemSettings: () => Linking.openSettings(),
};

export function onPushResponse(answer: (actionId: string, data: unknown) => Promise<void>) {
  const handled = new Set<string>();

  async function respond({
    actionIdentifier,
    notification,
  }: ExpoNotifications.NotificationResponse) {
    const { identifier, content } = notification.request;
    const key = `${identifier}:${actionIdentifier}`;
    if (handled.has(key)) return;
    handled.add(key);
    const data = "data" in content ? content.data : pushDataOf({ data: content });
    await answer(actionIdentifier, data);
  }

  function respondToLaunch() {
    const last = ExpoNotifications.getLastNotificationResponse();
    if (!last) return;
    ExpoNotifications.clearLastNotificationResponse();
    void respond(last);
  }

  ExpoNotifications.addNotificationResponseReceivedListener((response) => void respond(response));
  return { respond, respondToLaunch };
}

export function openingNotifications<Push>(read: ReadPush<Push>): OpeningNotifications<Push> {
  const opens = openings<Push>();
  const { respondToLaunch } = onPushResponse(async (actionId, data) => {
    const opened = openedPush(actionId, data, read);
    if (opened !== null) await opens.emit(opened);
  });
  return {
    ...phoneNotifications,
    onOpen(listener) {
      const stop = opens.add(listener);
      respondToLaunch();
      return stop;
    },
  };
}
