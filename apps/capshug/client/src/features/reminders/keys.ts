export const deviceChange = {
  mutationKey: ["capshug", "device-change"],
  scope: { id: "capshug-device-change" },
} as const;

export const reminderPreferencesKey = ["capshug", "reminder-preferences"] as const;

export const reminderPreferencesChange = {
  mutationKey: ["capshug", "reminder-preferences-change"],
  scope: { id: "capshug-reminder-preferences-change" },
} as const;
