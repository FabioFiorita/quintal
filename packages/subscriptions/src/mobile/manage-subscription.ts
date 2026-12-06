import { Linking } from "react-native";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";
import { subscriptionStatusLine, type SubscriptionStatusWords } from "./status-line.ts";

export interface ManageSubscriptionWords extends SubscriptionStatusWords {
  manage: string;
  cancelsWeb: string;
  keepsRenewing: string;
}

/** What Account shows about the subscription, and where Manage subscription opens. */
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
    active: subscription?.active,
    status: subscriptionStatusLine({ subscription, management, words, writeDate }),
    label: words.manage,
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal: management?.renews
      ? management.store === "web"
        ? words.cancelsWeb
        : words.keepsRenewing
      : null,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}
