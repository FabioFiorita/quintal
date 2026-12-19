export type SubscriptionScreenKey =
  | "account.subscription"
  | "app.retry"
  | "app.title"
  | "deleteAccount.cancelsWeb"
  | "deleteAccount.keepsRenewing"
  | "paywall.checkAgain"
  | "paywall.loadFailure"
  | "paywall.notYet"
  | "paywall.purchaseFailed"
  | "paywall.restoreFailed"
  | "subscription.ends"
  | "subscription.forGood"
  | "subscription.manage"
  | "subscription.monthly"
  | "subscription.renews"
  | "subscription.trialEnds"
  | "subscription.yearly";

export type TranslateSubscriptionScreen = (
  key: SubscriptionScreenKey,
  values: { date: string },
) => string;
