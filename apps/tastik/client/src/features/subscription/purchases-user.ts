import type { Session } from "@tastik/contracts";

declare const purchasesUser: unique symbol;

export type PurchasesUserId = string & { readonly [purchasesUser]: true };

export function purchasesUserId(session: Session): PurchasesUserId {
  return session.account.id as PurchasesUserId;
}
