import { forgetCustomer, type RevenueCat } from "@quintal/subscriptions/server";
import type { ListStore } from "../lists/domain.ts";
import type { customerDeletionStore } from "./store.ts";

type CustomerDeletions = ReturnType<typeof customerDeletionStore>;

export function deleteAccountData(
  lists: ListStore,
  revenueCat: RevenueCat,
  deletions: CustomerDeletions,
) {
  return async (accountId: string) => {
    await lists.deleteOwnedBy(accountId);
    try {
      await forgetCustomer(revenueCat, accountId);
    } catch {
      await deletions.postpone(accountId);
    }
  };
}

export async function retryCustomerDeletions(deletions: CustomerDeletions, revenueCat: RevenueCat) {
  const failures: unknown[] = [];
  for (const { accountId } of await deletions.deletedAccounts(25)) {
    try {
      await forgetCustomer(revenueCat, accountId);
      await deletions.complete(accountId);
    } catch (error) {
      await deletions.postpone(accountId);
      failures.push(error);
    }
  }
  if (failures.length) throw new AggregateError(failures, "RevenueCat customer deletion failed");
}
