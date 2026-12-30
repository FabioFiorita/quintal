import type { Session } from "@quintal/auth/contracts";
import type { EventAnalytics } from "@quintal/integrations/analytics";
import { useMutation } from "@tanstack/react-query";
import { purchasesUserId } from "../client/purchases-user.ts";
import type { SubscriptionCheck } from "../client/subscription-check.ts";
import type { phonePurchaseEventSchemas } from "../contracts/events.ts";
import type { Purchases } from "./purchases/purchases.ts";

export interface RestorePurchasesOptions {
  session: Session | null | undefined;
  purchases: Pick<Purchases, "restore">;
  analytics: EventAnalytics<typeof phonePurchaseEventSchemas>;
  check: Pick<SubscriptionCheck, "mutateAsync">;
}

export function useRestorePurchases({
  session,
  purchases,
  analytics,
  check,
}: RestorePurchasesOptions) {
  return useMutation({
    networkMode: "always",
    mutationFn: async () => {
      if (!session) throw new Error("Restoring purchases needs a signed-in account.");
      const found = await purchases.restore(purchasesUserId(session));
      if (found) analytics.record("purchases_restored", {});
      const { active } = await check.mutateAsync(undefined);
      if (!found) analytics.record("subscription_checked", { active });
      return active;
    },
  });
}
