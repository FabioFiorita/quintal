import { useAppLanguage } from "@quintal/i18n/language";
import { useSignInLanguage, type SignInWords } from "./sign-in-language.ts";

interface WordsOfEachApp {
  "app.title": string;
  "deleteAccount.detail": "{{email}}";
  "deleteAccount.finalDetail": "{{email}}";
  "devices.signOutOneDetail": string;
  "devices.signOutOthersDetail": string;
  "help.shareMessage": "{{url}}";
  "signOut.detail": string;
  "update.detail": string;
}

export type AccountScreenWords = SignInWords & WordsOfEachApp;

export function useAccountLanguage() {
  const { problemText } = useSignInLanguage();
  const { t, locale } = useAppLanguage<AccountScreenWords>();
  return { t, locale, problemText };
}
