import { forgetCustomer, type RevenueCat } from "@quintal/subscriptions/server";
import type { ListStore } from "../lists/domain.ts";

export function deleteAccountData(lists: ListStore, revenueCat: RevenueCat) {
  return async (accountId: string) => {
    await lists.deleteOwnedBy(accountId);
    await forgetCustomer(revenueCat, accountId).catch((error: unknown) => {
      console.error("RevenueCat still holds the customer of a deleted account", accountId, error);
    });
  };
}
