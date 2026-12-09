import { Linking } from "react-native";
import { subscriptionSummary, type SubscriptionWords } from "../client/summary.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export interface ManageSubscriptionWords extends SubscriptionWords {
  section: string;
  subscribe: string;
  manage: string;
  cancelsWeb: string;
  keepsRenewing: string;
}

export function manageSubscription({
  subscription,
  management,
  words,
  writeDate,
}: {
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  words: ManageSubscriptionWords;
  writeDate: (instant: string) => string;
}) {
  const url = management?.url ?? null;
  return {
    ...subscriptionSummary({ subscription, management, words, writeDate }),
    words,
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal: management?.renews
      ? management.store === "web"
        ? words.cancelsWeb
        : words.keepsRenewing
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
