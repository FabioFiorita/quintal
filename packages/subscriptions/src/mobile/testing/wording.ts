import type { SubscriptionScreenKey, TranslateSubscriptionScreen } from "../wording.ts";

const words: Record<SubscriptionScreenKey, string> = {
  "account.subscription": "Subscription",
  "app.retry": "Try again",
  "app.title": "Example",
  "deleteAccount.cancelsWeb": "Deleting also cancels your subscription.",
  "deleteAccount.keepsRenewing": "Your subscription keeps renewing until you cancel it.",
  "paywall.checkAgain": "I already subscribed",
  "paywall.loadFailure": "The plans didn't load.",
  "paywall.notYet": "No subscription yet.",
  "paywall.purchaseFailed": "The purchase didn't go through.",
  "paywall.restoreFailed": "Couldn't restore.",
  "subscription.ends": "Ends on {{date}}.",
  "subscription.forGood": "No end date.",
  "subscription.manage": "Manage subscription",
  "subscription.monthly": "Monthly plan",
  "subscription.renews": "Renews on {{date}}.",
  "subscription.trialEnds": "Your free week ends on {{date}}.",
  "subscription.yearly": "Yearly plan",
};

export const exampleWords: TranslateSubscriptionScreen = (key, { date }) =>
  words[key].replace("{{date}}", date);
