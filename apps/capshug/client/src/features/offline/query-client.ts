import { createOfflineQueryClient, type OfflineQueryClientOptions } from "@quintal/api/client";
import { sessionCheck } from "@quintal/auth/client";
import type { CapshugClient } from "../../client.ts";
import { accountScope } from "../account/scope.ts";
import { skipDosesMutationOptions } from "../doses/skip-doses.ts";
import { snoozeDosesMutationOptions } from "../doses/snooze-doses.ts";
import { takeAsNeededMutationOptions } from "../doses/take-as-needed.ts";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { undoDosesMutationOptions } from "../doses/undo-doses.ts";
import { reloadUnlessChanging } from "../medicines/keys.ts";
import { capshugOffline } from "./persist.ts";

export type CapshugQueryClientOptions = OfflineQueryClientOptions;

export function createCapshugQueryClient(
  client: CapshugClient,
  options: CapshugQueryClientOptions = {},
) {
  const queryClient = createOfflineQueryClient(capshugOffline, {
    ...options,
    checkSession: sessionCheck(client, accountScope),
    changes: [
      takeDosesMutationOptions(client),
      skipDosesMutationOptions(client),
      snoozeDosesMutationOptions(client),
      takeAsNeededMutationOptions(client),
      undoDosesMutationOptions(client),
    ],
  });
  reloadUnlessChanging(queryClient);
  return queryClient;
}
