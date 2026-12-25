import type { PersonTimeZone, Today } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { refreshMedicinesAndDays } from "../medicines/keys.ts";

export const timeZoneChange = {
  mutationKey: ["capshug", "time-zone-change"],
  scope: { id: "capshug-time-zone-change" },
} as const;

export function phoneTimeZoneToFollow(client: CapshugClient, day: Pick<Today, "timeZone">) {
  const timeZone = client.timeZone();
  return day.timeZone === null || day.timeZone === timeZone ? null : timeZone;
}

export function followTimeZoneMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...timeZoneChange,
    mutationFn: (input: PersonTimeZone) => client.followTimeZone(input),
    onSuccess: async (_followed, _input, _context, { client: queryClient }) =>
      refreshMedicinesAndDays(queryClient),
  });
}

export const useFollowTimeZone = capshug.change(followTimeZoneMutationOptions);
