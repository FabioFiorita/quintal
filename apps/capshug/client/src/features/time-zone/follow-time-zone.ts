import type { PersonTimeZone, Today } from "@capshug/contracts";
import { mutationOptions, useMutation, type QueryClient } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { daysKey } from "../doses/keys.ts";
import { historiesKey } from "../history/keys.ts";
import { medicinesKey } from "../medicines/keys.ts";
import { reportsKey } from "../reports/keys.ts";

export const timeZoneChange = {
  mutationKey: ["capshug", "time-zone-change"],
  scope: { id: "capshug-time-zone-change" },
} as const;

export function phoneTimeZoneToFollow(client: CapshugClient, day: Pick<Today, "timeZone">) {
  const timeZone = client.timeZone();
  return day.timeZone === null || day.timeZone === timeZone ? null : timeZone;
}

function refreshAfterTimeZoneChange(queryClient: QueryClient) {
  return Promise.all(
    [daysKey, medicinesKey, historiesKey, reportsKey].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

export function followTimeZoneMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...timeZoneChange,
    mutationFn: (input: PersonTimeZone) => client.followTimeZone(input),
    onSuccess: async (_followed, _input, _context, { client: queryClient }) =>
      refreshAfterTimeZoneChange(queryClient),
  });
}

export function useFollowTimeZone() {
  return useMutation(followTimeZoneMutationOptions(useCapshugClient()));
}
