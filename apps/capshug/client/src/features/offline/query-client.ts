import { createOfflineQueryClient, type OfflineQueryClientOptions } from "@quintal/api/client";
import { sessionCheck } from "@quintal/auth/client";
import type { CapshugClient } from "../../client.ts";
import { accountScope } from "../account/scope.ts";
import {
  skipDosesChange,
  snoozeDosesChange,
  takeAsNeededChange,
  takeDosesChange,
} from "../doses/keys.ts";
import { skipDosesMutationOptions } from "../doses/skip-doses.ts";
import { snoozeDosesMutationOptions } from "../doses/snooze-doses.ts";
import { takeAsNeededMutationOptions } from "../doses/take-as-needed.ts";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { capshugOffline } from "./persist.ts";

export type CapshugQueryClientOptions = OfflineQueryClientOptions;

export function createCapshugQueryClient(
  client: CapshugClient,
  options: CapshugQueryClientOptions = {},
) {
  const queryClient = createOfflineQueryClient(capshugOffline, {
    ...options,
    checkSession: sessionCheck(client, accountScope),
  });
  queryClient.setMutationDefaults(takeDosesChange.mutationKey, takeDosesMutationOptions(client));
  queryClient.setMutationDefaults(skipDosesChange.mutationKey, skipDosesMutationOptions(client));
  queryClient.setMutationDefaults(
    snoozeDosesChange.mutationKey,
    snoozeDosesMutationOptions(client),
  );
  queryClient.setMutationDefaults(
    takeAsNeededChange.mutationKey,
    takeAsNeededMutationOptions(client),
  );
  return queryClient;
}
