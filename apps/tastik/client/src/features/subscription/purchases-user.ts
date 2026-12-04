import type { Session } from "@quintal/auth/contracts";

declare const purchasesUser: unique symbol;

export type PurchasesUserId = string & { readonly [purchasesUser]: true };

export function purchasesUserId(session: {
  account: Pick<Session["account"], "id">;
}): PurchasesUserId {
  return session.account.id as PurchasesUserId;
}
