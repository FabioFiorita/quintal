import { useAppLanguage } from "@quintal/i18n/language";
import type { ScreenWords } from "@quintal/ui/wording";
import { accountProblem } from "../client/account-failure.ts";
import type { AccountWords } from "../locales/index.ts";

interface WordsOfEachApp {
  "app.title": string;
  "deleteAccount.detail": "{{email}}";
  "deleteAccount.finalDetail": "{{email}}";
  "devices.signOutOneDetail": string;
  "devices.signOutOthersDetail": string;
  "error.notSignedIn": string;
  "help.shareMessage": "{{url}}";
  "help.systemSettings": string;
  "offline.needsConnection": string;
  "signInMethods.inUseApple": string;
  "signInMethods.inUseGoogle": string;
  "signOut.detail": string;
  "update.detail": string;
}

export type AccountScreenWords = AccountWords &
  Pick<ScreenWords, "app.unexpectedError"> &
  WordsOfEachApp;

export function useAccountLanguage() {
  const { t, locale } = useAppLanguage<AccountScreenWords>();
  return { t, locale, problemText: (error: unknown) => t(accountProblem(error)) };
}
