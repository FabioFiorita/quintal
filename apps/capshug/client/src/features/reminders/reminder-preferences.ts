import type { UpdateReminderPreferences } from "@capshug/contracts";
import { savesPreferences } from "@quintal/api/client";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";

const reminderPreferencesKey = ["capshug", "reminder-preferences"] as const;

export const [, useReminderPreferences] = capshug.query(reminderPreferencesKey, (client, signal) =>
  client.reminderPreferences(signal),
);

export function updateReminderPreferencesMutationOptions(client: CapshugClient) {
  return savesPreferences(reminderPreferencesKey, (changes: UpdateReminderPreferences) =>
    client.updateReminderPreferences(changes),
  );
}

export const useUpdateReminderPreferences = capshug.change(
  updateReminderPreferencesMutationOptions,
);
