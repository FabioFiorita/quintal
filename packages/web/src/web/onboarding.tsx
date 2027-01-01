import { useKeptOnDevice } from "@quintal/api/client";
import type { AccountHooks } from "@quintal/auth/client";
import type { SignInFailed } from "@quintal/auth/contracts";
import {
  SignInForm,
  SignUpForm,
  TwoStepCodeForm,
  VerifyEmailScreen,
  type AccountPages,
  type SocialSignIn,
} from "@quintal/auth/web";
import type { AccountWords } from "@quintal/auth/wording";
import { useAppLanguage } from "@quintal/i18n/language";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import type {
  AccountState,
  OnboardingEvent,
  OnboardingFlow as Flow,
} from "@quintal/onboarding/contracts";
import {
  OnboardingFlow,
  type AccountMode,
  type AccountProps,
  type ConfirmProps,
  type OnboardingFlowProps,
} from "@quintal/onboarding/web";
import { Button, useWhenReady } from "@quintal/ui/web";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

type DoneHere =
  | "Account"
  | "Confirm"
  | "accountReady"
  | "confirming"
  | "onComplete"
  | "onEvent"
  | "onSave"
  | "onSignIn"
  | "saved";

export function webOnboarding({
  account,
  pages,
  useSocialSignIn,
  useSignInFailed = () => undefined,
}: {
  account: AccountHooks;
  pages: AccountPages;
  useSocialSignIn: (returnTo: string) => SocialSignIn | undefined;
  useSignInFailed?: () => ((failure: SignInFailed) => void) | undefined;
}) {
  function AccountForms({
    mode,
    onModeChange,
    onStart,
    returnTo,
  }: {
    mode: AccountMode;
    onModeChange: (mode: AccountMode) => void;
    onStart?: AccountProps<Flow>["choose"];
    returnTo: string;
  }) {
    const { t } = useAppLanguage<AccountWords>();
    const router = useRouter();
    const social = useSocialSignIn(returnTo);
    const onFailed = useSignInFailed();
    const signIn = account.useSignIn();
    const signUp = account.useSignUp();
    const verifyTwoFactor = account.useVerifyTwoFactor();
    const [askingForCode, setAskingForCode] = useState(false);
    const onSignedIn = () => void router.invalidate();
    if (askingForCode) {
      return <TwoStepCodeForm verifyTwoFactor={verifyTwoFactor} onSignedIn={onSignedIn} />;
    }
    const signsIn = mode === "signIn";
    return (
      <div className="grid gap-4">
        {signsIn ? (
          <SignInForm
            pages={pages}
            signIn={signIn}
            social={social}
            onStart={onStart}
            onFailed={onFailed}
            onSignedIn={onSignedIn}
            onCodeNeeded={() => setAskingForCode(true)}
          />
        ) : (
          <SignUpForm
            signUp={signUp}
            onSignedIn={onSignedIn}
            social={social}
            onStart={onStart}
            onFailed={onFailed}
          />
        )}
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-fit"
          onClick={() => {
            if (signIn.isError) signIn.reset();
            if (signUp.isError) signUp.reset();
            onModeChange(signsIn ? "signUp" : "signIn");
          }}
        >
          {t(signsIn ? "signIn.toSignUp" : "signUp.toSignIn")}
        </Button>
      </div>
    );
  }

  function Account({ choose, mode, onModeChange }: AccountProps<Flow>) {
    return (
      <AccountForms onStart={choose} mode={mode} onModeChange={onModeChange} returnTo="/welcome" />
    );
  }

  function Confirm({ progress }: ConfirmProps) {
    const router = useRouter();
    const session = account.useSession();
    const lookAgain = () => void router.invalidate();
    useWhenReady(session.data?.account.emailVerified ? "confirmed" : undefined, lookAgain);
    return (
      <VerifyEmailScreen
        pages={pages}
        session={session}
        resendVerification={account.useResendVerification()}
        signOut={account.useSignOut()}
        onSignedOut={lookAgain}
        progress={progress}
      />
    );
  }

  function Onboarding<const Of extends Flow>({
    onboarding,
    firstRunAccount,
    record,
    ...props
  }: {
    flow: Of;
    onboarding: OnboardingOnDevice;
    firstRunAccount: AccountState;
    record: (event: OnboardingEvent) => void;
  } & Omit<OnboardingFlowProps<Of>, DoneHere>) {
    const router = useRouter();
    const saved = useKeptOnDevice(onboarding);
    if (saved === undefined) return null;
    return (
      <OnboardingFlow
        {...props}
        Account={Account}
        Confirm={Confirm}
        confirming={firstRunAccount === "unconfirmed"}
        accountReady={firstRunAccount === "ready"}
        saved={saved}
        onSave={(journey) => void onboarding.save(journey)}
        onSignIn={() => void router.navigate({ to: "/sign-in" })}
        onEvent={record}
        onComplete={() =>
          void onboarding.forget().then(() => router.navigate({ to: "/", replace: true }))
        }
      />
    );
  }

  return { AccountForms, Onboarding };
}
