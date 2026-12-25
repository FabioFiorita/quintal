import { subscriptionWording } from "../../locales/index.ts";
import type { SubscriptionScreenKey, TranslateSubscriptionScreen } from "../wording.ts";

const words: Record<SubscriptionScreenKey, string> = {
  ...subscriptionWording("Example").en,
  "app.retry": "Try again",
  "deleteAccount.cancelsWeb": "Deleting also cancels your subscription.",
  "paywall.notYet": "No subscription yet.",
};

export const exampleWords: TranslateSubscriptionScreen = (key, { date }) =>
  words[key].replace("{{date}}", date);
