import { capshug } from "../../product.ts";
import { reminderPreferencesKey } from "./keys.ts";

export const [reminderPreferencesQueryOptions, useReminderPreferences] = capshug.query(
  reminderPreferencesKey,
  (client, signal) => client.reminderPreferences(signal),
);
