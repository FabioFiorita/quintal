import { noAlarmClock, type AlarmClock } from "@quintal/apple";
import { createAppleAlarmClock } from "@quintal/apple/mobile";
import { Platform } from "react-native";
import { alarmTint } from "./tint.ts";

export const alarmTakeIntents = "CapshugAlarmTake";

export function phoneAlarms(): AlarmClock {
  if (Platform.OS !== "ios") return noAlarmClock;
  return createAppleAlarmClock({ tint: alarmTint, takeIntents: alarmTakeIntents });
}
