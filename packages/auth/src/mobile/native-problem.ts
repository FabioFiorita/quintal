import { AppleSignInUnfinished } from "../native-sign-in/native-sign-in.ts";
import { useAccountLanguage } from "./language.ts";

export function useNativeSignInProblem() {
  const { t, problemText } = useAccountLanguage();
  return (error: unknown) =>
    error instanceof AppleSignInUnfinished ? t("signIn.appleUnfinished") : problemText(error);
}
