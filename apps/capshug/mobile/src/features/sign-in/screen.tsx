import {
  ForgotPasswordScreen as SharedForgotPasswordScreen,
  SignInScreen as SharedSignInScreen,
  TwoStepCodeScreen as SharedTwoStepCodeScreen,
} from "@quintal/auth/mobile";
import { useRequestPasswordReset, useSignIn, useSignUp, useVerifyTwoFactor } from "@capshug/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useAccountScreenProduct } from "../account/product.ts";

export function SignInScreen() {
  const { analytics } = useIntegrations();
  const router = useRouter();
  return (
    <SharedSignInScreen
      product={useAccountScreenProduct()}
      signIn={useSignIn()}
      signUp={useSignUp()}
      onSignedIn={() => analytics.signedIn()}
      onForgotPassword={(email) =>
        router.navigate({ pathname: "/forgot-password", params: { email } })
      }
      onCodeNeeded={() => router.navigate("/two-step-code")}
    />
  );
}

export function ForgotPasswordScreen({ email }: { email?: string }) {
  return (
    <SharedForgotPasswordScreen
      product={useAccountScreenProduct()}
      requestPasswordReset={useRequestPasswordReset()}
      email={email}
    />
  );
}

export function TwoStepCodeScreen() {
  const { analytics } = useIntegrations();
  return (
    <SharedTwoStepCodeScreen
      product={useAccountScreenProduct()}
      verifyTwoFactor={useVerifyTwoFactor()}
      onSignedIn={() => analytics.signedIn()}
    />
  );
}
