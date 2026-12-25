import { Linking } from "react-native";
import { subscriptionSummary } from "../client/summary.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import type { useSubscriptionLanguage } from "./language.ts";

export interface PlanWords {
  subscribe: string;
  none: string;
  writeDate: (instant: string) => string;
}

export function manageSubscription({
  subscription,
  management,
  t,
  none,
  writeDate,
}: Omit<PlanWords, "subscribe"> & {
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  t: ReturnType<typeof useSubscriptionLanguage>["t"];
}) {
  const url = management?.url ?? null;
  return {
    ...subscriptionSummary({
      subscription,
      management,
      words: {
        plans: { yearly: t("subscription.yearly"), monthly: t("subscription.monthly") },
        renews: (date) => t("subscription.renews", { date }),
        trialEnds: (date) => t("subscription.trialEnds", { date }),
        ends: (date) => t("subscription.ends", { date }),
        forGood: t("subscription.forGood"),
        none,
      },
      writeDate,
    }),
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal: management?.renews
      ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
      : null,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}
