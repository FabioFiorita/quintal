import {
  ForgotPasswordScreen as SharedForgotPasswordScreen,
  SignInForm,
  SignInScreen as SharedSignInScreen,
  type SignInMethod,
  TwoStepCodeScreen as SharedTwoStepCodeScreen,
} from "@quintal/auth/mobile";
import {
  useRequestPasswordReset,
  useSignIn,
  useSignInWithIdToken,
  useSignUp,
  useVerifyTwoFactor,
} from "@capshug/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useAccountScreenProduct } from "../account/product.ts";

export function SignInScreen() {
  const { analytics, nativeSignIn } = useIntegrations();
  const router = useRouter();
  const signInWithIdToken = useSignInWithIdToken();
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
      social={
        nativeSignIn.providers.length > 0
          ? { ...nativeSignIn, signIn: signInWithIdToken }
          : undefined
      }
    />
  );
}

export function CreateAccountForm({ onStart }: { onStart: (method: SignInMethod) => void }) {
  const { analytics, nativeSignIn } = useIntegrations();
  const router = useRouter();
  const signInWithIdToken = useSignInWithIdToken();
  return (
    <SignInForm
      product={useAccountScreenProduct()}
      signIn={useSignIn()}
      signUp={useSignUp()}
      startIn="signUp"
      onStart={onStart}
      onSignedIn={() => analytics.signedIn()}
      onForgotPassword={(email) =>
        router.navigate({ pathname: "/forgot-password", params: { email } })
      }
      onCodeNeeded={() => router.navigate("/two-step-code")}
      social={
        nativeSignIn.providers.length > 0
          ? { ...nativeSignIn, signIn: signInWithIdToken }
          : undefined
      }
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
