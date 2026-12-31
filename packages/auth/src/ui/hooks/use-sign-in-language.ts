import { useAppLanguage, type WordsOfApp } from "@quintal/i18n/language";
import type { ScreenWords } from "@quintal/ui/wording";
import { accountProblem } from "../../client/account-failure.ts";
import type { AccountWords } from "../../locales/index.ts";

export type SignInWords = AccountWords &
  Pick<ScreenWords, "app.unexpectedError" | "offline.needsConnection"> & {
    "error.notSignedIn": string;
  };

export function useSignInLanguage() {
  const { t, locale } = useAppLanguage<SignInWords>();
  return { t, locale, problemText: (error: unknown) => t(accountProblem(error)) };
}

export function useSignInLanguageWith<Words extends WordsOfApp<Words>>() {
  const { problemText } = useSignInLanguage();
  const { t, locale } = useAppLanguage<Words>();
  return { t, locale, problemText };
}

export interface WordsOfEachApp {
  "deleteAccount.detail": "{{email}}";
  "deleteAccount.finalDetail": "{{email}}";
  "devices.signOutOneDetail": string;
  "devices.signOutOthersDetail": string;
  "update.detail": string;
}
