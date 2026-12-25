import type { SubscriptionWordingKey } from "../locales/index.ts";

export type SubscriptionScreenKey =
  | Exclude<SubscriptionWordingKey, "paywall.monthly" | "paywall.yearlyTrial">
  | "app.retry"
  | "deleteAccount.cancelsWeb"
  | "paywall.notYet";

export type TranslateSubscriptionScreen = (
  key: SubscriptionScreenKey,
  values: { date: string },
) => string;
