import type { UpdateReminderPreferences } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { refreshReminderPreferences, reminderPreferencesChange } from "./keys.ts";

export function updateReminderPreferencesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...reminderPreferencesChange,
    mutationFn: (input: UpdateReminderPreferences) => client.updateReminderPreferences(input),
    onSettled: async (_preferences, _error, _input, _context, { client: queryClient }) =>
      refreshReminderPreferences(queryClient),
  });
}

export function useUpdateReminderPreferences() {
  return useMutation(updateReminderPreferencesMutationOptions(useCapshugClient()));
}
