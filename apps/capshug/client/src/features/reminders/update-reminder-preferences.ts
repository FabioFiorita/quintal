import type { ReminderPreferences, UpdateReminderPreferences } from "@capshug/contracts";
import {
  changeCachedQuery,
  changesSending,
  restoreCachedQuery,
  settleCachedQuery,
} from "@quintal/api/client";
import { mutationOptions, useMutation, type QueryClient } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { reminderPreferencesChange, reminderPreferencesKey } from "./keys.ts";

function isLastPreferencesChange(queryClient: QueryClient) {
  return changesSending(queryClient, reminderPreferencesChange.mutationKey) <= 1;
}

export function updateReminderPreferencesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...reminderPreferencesChange,
    mutationFn: (input: UpdateReminderPreferences) => client.updateReminderPreferences(input),
    onMutate: (input, { client: queryClient }) =>
      changeCachedQuery<ReminderPreferences>(queryClient, reminderPreferencesKey, (shown) => ({
        lowStockAlerts: input.lowStockAlerts ?? shown.lowStockAlerts,
        progressNotifications: input.progressNotifications ?? shown.progressNotifications,
      })),
    onSuccess: (preferences, _input, before, { client: queryClient }) => {
      if (isLastPreferencesChange(queryClient)) {
        settleCachedQuery(queryClient, reminderPreferencesKey, before, preferences);
      }
    },
    onError: (_error, _input, before, { client: queryClient }) =>
      restoreCachedQuery(queryClient, reminderPreferencesKey, before),
    onSettled: async (_preferences, error, _input, _before, { client: queryClient }) => {
      if (error && isLastPreferencesChange(queryClient)) {
        await queryClient.invalidateQueries({ queryKey: reminderPreferencesKey });
      }
    },
  });
}

export function useUpdateReminderPreferences() {
  return useMutation(updateReminderPreferencesMutationOptions(useCapshugClient()));
}
