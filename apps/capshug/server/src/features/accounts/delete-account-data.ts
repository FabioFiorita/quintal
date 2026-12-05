import { forgetCustomer, type RevenueCat } from "@quintal/subscriptions/server";
import type { MedicineStore } from "../medicines/domain.ts";

export function deleteAccountData(medicines: MedicineStore, revenueCat: RevenueCat) {
  return async (accountId: string) => {
    await medicines.deleteOwnedBy(accountId);
    await forgetCustomer(revenueCat, accountId).catch((error: unknown) => {
      console.error("RevenueCat still holds the customer of a deleted account", accountId, error);
    });
  };
}
