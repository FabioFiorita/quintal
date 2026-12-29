import { useAppLanguage } from "@quintal/i18n/language";
import type { ScreenWords } from "@quintal/ui/wording";
import { accountProblem } from "../client/account-failure.ts";
import type { AccountWords } from "../locales/index.ts";

export type SignInWords = AccountWords &
  Pick<ScreenWords, "app.unexpectedError" | "offline.needsConnection"> & {
    "error.notSignedIn": string;
  };

export function useSignInLanguage() {
  const { t, locale } = useAppLanguage<SignInWords>();
  return { t, locale, problemText: (error: unknown) => t(accountProblem(error)) };
}
