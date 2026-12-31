import type { AccountWords } from "@quintal/auth/wording";
import { useAppLanguage } from "@quintal/i18n/language";
import type { ScreenWords } from "@quintal/ui/wording";
import type { subscriptionProblem } from "../client/subscription-problem.ts";
import type { SubscriptionWords } from "../locales/index.ts";

interface WordsOfEachApp {
  "deleteAccount.cancelsWeb": string;
  "error.notSignedIn": string;
}

type SubscriptionScreenWords = Omit<SubscriptionWords, `trialEmail.${string}`> &
  Pick<
    AccountWords,
    "app.title" | Extract<ReturnType<typeof subscriptionProblem>, keyof AccountWords>
  > &
  Pick<ScreenWords, "app.retry" | "app.unexpectedError" | "offline.needsConnection"> &
  WordsOfEachApp;

export function useSubscriptionLanguage() {
  return useAppLanguage<SubscriptionScreenWords>();
}
