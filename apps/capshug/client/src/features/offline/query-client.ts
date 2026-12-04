import { createOfflineQueryClient, type OfflineQueryClientOptions } from "@quintal/api/client";
import { sessionCheck } from "@quintal/auth/client";
import type { CapshugClient } from "../../client.ts";
import { accountScope } from "../account/scope.ts";
import { skipDosesChange, takeDosesChange } from "../doses/keys.ts";
import { skipDosesMutationOptions } from "../doses/skip-doses.ts";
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
  return queryClient;
}
