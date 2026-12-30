import { useRequestPasswordReset, useSignIn, useVerifyTwoFactor } from "@porcelain/client";
import {
  ForgotPasswordScreen,
  SignInScreen,
  TwoStepCodeScreen,
} from "@quintal/auth/mobile/sign-in";
import { useLocalSearchParams, useRouter } from "expo-router";

const opensByItself = () => {};

export function SignIn() {
  const router = useRouter();
  return (
    <SignInScreen
      signIn={useSignIn()}
      onSignedIn={opensByItself}
      onForgotPassword={(email) =>
        router.navigate({ pathname: "/forgot-password", params: { email } })
      }
      onCodeNeeded={() => router.navigate("/two-step-code")}
    />
  );
}

export const TwoStepCode = () => (
  <TwoStepCodeScreen verifyTwoFactor={useVerifyTwoFactor()} onSignedIn={opensByItself} />
);

export function ForgotPassword() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  return <ForgotPasswordScreen requestPasswordReset={useRequestPasswordReset()} email={email} />;
}
