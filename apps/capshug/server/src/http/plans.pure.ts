import type { CreateMedicine } from "@capshug/contracts";
import {
  basicMedicineLimit,
  hasBasicTracking,
  hasImportedMedicines,
} from "@capshug/contracts/rules";
import { SubscriptionsError } from "@quintal/subscriptions/contracts/rules";
import type { ImportStore } from "../features/imports/domain.ts";
import type { MedicineStore } from "../features/medicines/domain.ts";

export type MedicinesAccess = "read" | "change" | "track" | "archive" | "add" | "generate";

export function accessToCreate({ stock }: Pick<CreateMedicine, "stock">): MedicinesAccess {
  return stock == null ? "add" : "change";
}

export interface PlanContext {
  accountId: string;
  imports: Pick<ImportStore, "receipt">;
  medicines: Pick<MedicineStore, "countMedicines">;
  isSubscribed: (accountId: string) => Promise<boolean>;
}

export async function medicineLimitFor(
  { accountId, imports, medicines, isSubscribed }: PlanContext,
  access: MedicinesAccess,
) {
  if (access === "read") return undefined;
  const receipt = access === "change" ? undefined : await imports.receipt(accountId);
  const imported = hasImportedMedicines(receipt);
  if (imported ? access === "archive" : access === "generate") return undefined;
  if (
    access === "track" &&
    imported &&
    hasBasicTracking(receipt, await medicines.countMedicines(accountId, "nonArchived"))
  ) {
    return undefined;
  }
  if (await isSubscribed(accountId)) return undefined;
  if (imported && access === "add") return basicMedicineLimit;
  throw new SubscriptionsError("subscription_required");
}
