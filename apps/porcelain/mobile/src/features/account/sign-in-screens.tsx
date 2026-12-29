import { useRequestPasswordReset, useSignIn, useVerifyTwoFactor } from "@porcelain/client/account";
import {
  ForgotPasswordScreen,
  SignInScreen,
  TwoStepCodeScreen,
} from "@quintal/auth/mobile/sign-in";
import { useLocalSearchParams, useRouter } from "expo-router";
import { keepSession } from "../../machine.ts";

const goOn = () => void keepSession();

export function SignIn() {
  const router = useRouter();
  return (
    <SignInScreen
      signIn={useSignIn()}
      onSignedIn={goOn}
      onForgotPassword={(email) =>
        router.navigate({ pathname: "/forgot-password", params: { email } })
      }
      onCodeNeeded={() => router.navigate("/two-step-code")}
    />
  );
}

export const TwoStepCode = () => (
  <TwoStepCodeScreen verifyTwoFactor={useVerifyTwoFactor()} onSignedIn={goOn} />
);

export function ForgotPassword() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  return <ForgotPasswordScreen requestPasswordReset={useRequestPasswordReset()} email={email} />;
}
