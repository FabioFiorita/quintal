import {
  ForgotPasswordScreen as SharedForgotPasswordScreen,
  SignInForm,
  SignInScreen as SharedSignInScreen,
  type SignInMode,
  type SignInStart,
  TwoStepCodeScreen as SharedTwoStepCodeScreen,
} from "@quintal/auth/mobile";
import {
  useRequestPasswordReset,
  useSignIn,
  useSignInWithIdToken,
  useSignUp,
  useVerifyTwoFactor,
  useSession,
} from "@capshug/client";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { useAccountScreenProduct } from "../account/product.ts";
import { LoadingWhile, TextLink, useLanguage } from "../../ui/index.ts";

function SignInFields() {
  const { analytics, nativeSignIn } = useIntegrations();
  const router = useRouter();
  const signInWithIdToken = useSignInWithIdToken();
  return (
    <SharedSignInScreen
      product={useAccountScreenProduct()}
      signIn={useSignIn()}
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

export function CreateAccountForm({
  onStart,
  mode,
  onModeChange,
}: {
  onStart: (method: SignInStart) => void;
  mode: SignInMode;
  onModeChange: (mode: SignInMode) => void;
}) {
  const { t } = useLanguage();
  const { analytics, nativeSignIn } = useIntegrations();
  const router = useRouter();
  const signInWithIdToken = useSignInWithIdToken();
  return (
    <SignInForm
      agreement={{
        label: t("signUp.agreement"),
        problem: t("signUp.agreementProblem"),
        policy: <TextLink label={t("privacy.title")} href="/privacy" />,
      }}
      product={useAccountScreenProduct()}
      signIn={useSignIn()}
      signUp={useSignUp()}
      mode={mode}
      onModeChange={onModeChange}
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

function TwoStepCodeFields() {
  const { analytics } = useIntegrations();
  return (
    <SharedTwoStepCodeScreen
      product={useAccountScreenProduct()}
      verifyTwoFactor={useVerifyTwoFactor()}
      onSignedIn={() => analytics.signedIn()}
    />
  );
}

function UntilSignedIn({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const session = useSession();
  return (
    <LoadingWhile waiting={session.data != null} label={t("app.title")}>
      {children}
    </LoadingWhile>
  );
}

export function SignInScreen() {
  return (
    <UntilSignedIn>
      <SignInFields />
    </UntilSignedIn>
  );
}

export function TwoStepCodeScreen() {
  return (
    <UntilSignedIn>
      <TwoStepCodeFields />
    </UntilSignedIn>
  );
}
