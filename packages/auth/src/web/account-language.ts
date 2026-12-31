import type { ScreenWords } from "@quintal/ui/wording";
import {
  useSignInLanguageWith,
  type SignInWords,
  type WordsOfEachApp,
} from "../ui/hooks/use-sign-in-language.ts";

interface WordsOfEachWebApp extends WordsOfEachApp {
  "account.deleteDetail": string;
  "account.everything": string;
  "signIn.ended": string;
}

type WebAccountWords = SignInWords &
  Pick<ScreenWords, "app.cancel" | "app.close"> &
  WordsOfEachWebApp;

export const useWebAccountLanguage = () => useSignInLanguageWith<WebAccountWords>();
