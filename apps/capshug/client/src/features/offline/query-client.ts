import {
  doseVersionsSchema,
  snoozeDosesSchema,
  takeAsNeededSchema,
  takeDosesSchema,
} from "@capshug/contracts";
import type { OfflineQueryClientOptions } from "@quintal/api/client";
import { z } from "zod";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import {
  skipDosesChange,
  snoozeDosesChange,
  takeAsNeededChange,
  takeDosesChange,
  undoDosesChange,
} from "../doses/keys.ts";
import { skipDosesMutationOptions } from "../doses/skip-doses.ts";
import { snoozeDosesMutationOptions } from "../doses/snooze-doses.ts";
import { takeAsNeededMutationOptions } from "../doses/take-as-needed.ts";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { undoDosesMutationOptions } from "../doses/undo-doses.ts";
import { reloadUnlessChanging } from "../medicines/keys.ts";

const { createQueryClient, keepOffline } = capshug.offline([
  {
    change: takeDosesChange,
    variables: takeDosesSchema.required(),
    options: takeDosesMutationOptions,
  },
  { change: skipDosesChange, variables: doseVersionsSchema, options: skipDosesMutationOptions },
  { change: undoDosesChange, variables: doseVersionsSchema, options: undoDosesMutationOptions },
  {
    change: snoozeDosesChange,
    variables: snoozeDosesSchema.required(),
    options: snoozeDosesMutationOptions,
  },
  {
    change: takeAsNeededChange,
    variables: z.object({ medicineId: z.uuid(), dose: takeAsNeededSchema.required() }),
    options: takeAsNeededMutationOptions,
  },
]);

export { keepOffline };

export function createCapshugQueryClient(
  client: CapshugClient,
  options?: OfflineQueryClientOptions,
) {
  const queryClient = createQueryClient(client, options);
  reloadUnlessChanging(queryClient);
  return queryClient;
}
