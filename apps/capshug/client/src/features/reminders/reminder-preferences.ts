import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { reminderPreferencesKey } from "./keys.ts";

export function reminderPreferencesQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: reminderPreferencesKey,
    queryFn: ({ signal }) => client.reminderPreferences(signal),
  });
}

export function useReminderPreferences() {
  return useQuery(reminderPreferencesQueryOptions(useCapshugClient()));
}
