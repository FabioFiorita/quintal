import { AppleSignInUnfinished } from "../native-sign-in/native-sign-in.ts";
import { useSignInLanguage } from "../ui/hooks/use-sign-in-language.ts";

export function useNativeSignInProblem() {
  const { t, problemText } = useSignInLanguage();
  return (error: unknown) =>
    error instanceof AppleSignInUnfinished ? t("signIn.appleUnfinished") : problemText(error);
}
