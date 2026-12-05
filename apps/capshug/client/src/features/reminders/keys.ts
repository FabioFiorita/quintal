import type { QueryClient } from "@tanstack/react-query";

export const devicesKey = ["capshug", "devices"] as const;

export const deviceChange = {
  mutationKey: ["capshug", "device-change"],
  scope: { id: "capshug-device-change" },
} as const;

export function refreshDevices(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: devicesKey });
}

export const reminderPreferencesKey = ["capshug", "reminder-preferences"] as const;

export const reminderPreferencesChange = {
  mutationKey: ["capshug", "reminder-preferences-change"],
  scope: { id: "capshug-reminder-preferences-change" },
} as const;

export function refreshReminderPreferences(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: reminderPreferencesKey });
}
