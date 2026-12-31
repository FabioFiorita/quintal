import {
  useSignInLanguageWith,
  type SignInWords,
  type WordsOfEachApp,
} from "../ui/hooks/use-sign-in-language.ts";

interface WordsOfEachPhoneApp extends WordsOfEachApp {
  "help.shareMessage": "{{url}}";
  "signOut.detail": string;
  "update.detail": string;
}

export type AccountScreenWords = SignInWords & WordsOfEachPhoneApp;

export const useAccountLanguage = () => useSignInLanguageWith<AccountScreenWords>();
