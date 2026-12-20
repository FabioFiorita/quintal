import { Linking } from "react-native";
import { subscriptionSummary } from "../client/summary.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import type { SubscriptionScreenKey, TranslateSubscriptionScreen } from "./wording.ts";

export function manageSubscription({
  subscription,
  management,
  translate,
  subscribe,
  none,
  writeDate,
}: {
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  translate: TranslateSubscriptionScreen;
  subscribe: string;
  none: string;
  writeDate: (instant: string) => string;
}) {
  const t = (key: SubscriptionScreenKey, date = "") => translate(key, { date });
  const url = management?.url ?? null;
  return {
    ...subscriptionSummary({
      subscription,
      management,
      words: {
        plans: { yearly: t("subscription.yearly"), monthly: t("subscription.monthly") },
        renews: (date) => t("subscription.renews", date),
        trialEnds: (date) => t("subscription.trialEnds", date),
        ends: (date) => t("subscription.ends", date),
        forGood: t("subscription.forGood"),
        none,
      },
      writeDate,
    }),
    words: {
      section: t("account.subscription"),
      subscribe,
      manage: t("subscription.manage"),
    },
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal: management?.renews
      ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
      : null,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}

export type ManagedSubscription = ReturnType<typeof manageSubscription>;

export function deleteChoices(subscription: ManagedSubscription) {
  return {
    deleteNotice: subscription.renewal,
    deleteAlternative:
      subscription.offerBeforeDeleting && subscription.open
        ? { label: subscription.words.manage, onPress: subscription.open }
        : undefined,
  };
}
