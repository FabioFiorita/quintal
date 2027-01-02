import { pushDataSchema, type PushData } from "@porcelain/contracts";
import type { OpeningNotifications } from "@quintal/integrations/notifications";
import { openingNotifications } from "@quintal/integrations/notifications/mobile";
import { translator } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import * as ExpoNotifications from "expo-notifications";
import { Platform } from "react-native";

const channelId = "default";

const readPush = (data: unknown) => pushDataSchema.safeParse(data).data ?? null;

export function reviewNotifications(locale: Locale): OpeningNotifications<PushData> {
  if (Platform.OS === "android")
    void ExpoNotifications.setNotificationChannelAsync(channelId, {
      name: translator(locale)("sidebar.title"),
      importance: ExpoNotifications.AndroidImportance.HIGH,
    });
  const phone = openingNotifications(readPush);
  if (!__DEV__) return phone;
  return {
    ...phone,
    getPushToken: () => phone.getPushToken().catch(() => "ExponentPushToken[emulator]"),
  };
}

export async function showPretendPush(title: string, body: string, data: PushData) {
  await ExpoNotifications.requestPermissionsAsync();
  await ExpoNotifications.scheduleNotificationAsync({
    content: { title, body, data: { ...data } },
    trigger: {
      type: ExpoNotifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId,
    },
  });
}
