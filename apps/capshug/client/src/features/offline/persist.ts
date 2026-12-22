import {
  doseVersionsSchema,
  legacyImportStatusSchema,
  medicinesSchema,
  peopleSchema,
  snoozeDosesSchema,
  takeAsNeededSchema,
  takeDosesSchema,
  todayQuerySchema,
  todaySchema,
} from "@capshug/contracts";
import {
  keepOffline as keepProductOffline,
  type OfflineProduct,
  type OfflineStorage,
} from "@quintal/api/client";
import { offlineAccount } from "@quintal/auth/client";
import { subscriptionSchema } from "@quintal/subscriptions/contracts";
import type { QueryKey } from "@tanstack/react-query";
import { z } from "zod";
import { CapshugOfflineError } from "../../errors.ts";
import { accountScope } from "../account/scope.ts";
import {
  skipDosesChange,
  snoozeDosesChange,
  takeAsNeededChange,
  takeDosesChange,
  undoDosesChange,
} from "../doses/keys.ts";

export type { OfflineStorage };

export const offlineStorageKey = "capshug-offline";

function keptQuery(queryKey: QueryKey): z.ZodType | undefined {
  const [app, name, date, ...rest] = queryKey;
  if (app !== "capshug" || rest.length > 0) return undefined;
  if (name === "subscription" && date === undefined) return subscriptionSchema;
  if (name === "imports" && date === "legacy") return legacyImportStatusSchema.shape.receipt;
  if (name === "medicines" && date === undefined) return medicinesSchema;
  if (name === "people" && date === undefined) return peopleSchema;
  if (name === "day" && todayQuerySchema.shape.date.safeParse(date).success) return todaySchema;
  return undefined;
}

export const capshugOffline: OfflineProduct = {
  account: offlineAccount(accountScope),
  storageKey: offlineStorageKey,
  keptQuery,
  queuedChanges: [
    { mutationKey: takeDosesChange.mutationKey, variables: takeDosesSchema.required() },
    { mutationKey: skipDosesChange.mutationKey, variables: doseVersionsSchema },
    { mutationKey: undoDosesChange.mutationKey, variables: doseVersionsSchema },
    { mutationKey: snoozeDosesChange.mutationKey, variables: snoozeDosesSchema.required() },
    {
      mutationKey: takeAsNeededChange.mutationKey,
      variables: z.object({ medicineId: z.uuid(), dose: takeAsNeededSchema.required() }),
    },
  ],
  offlineError: () => new CapshugOfflineError(),
};

export const keepOffline = keepProductOffline(capshugOffline);
