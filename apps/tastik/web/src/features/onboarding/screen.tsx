import { SignInForm, SignUpForm, TwoStepCodeForm, VerifyEmailScreen } from "@quintal/auth/web";
import { useKeptOnDevice } from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  OnboardingFlow,
  type AccountProps,
  type ConfirmProps,
  type PaywallProps,
} from "@quintal/onboarding/web";
import { Button, useWhenReady } from "@quintal/ui/web";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useResendVerification,
  useSession,
  useSignOut,
  useTriedLists,
  useSignIn,
  useSignUp,
  useVerifyTwoFactor,
  type TastikOnboarding,
} from "@tastik/client";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { AppHeader } from "../../ui/app-header.tsx";
import { useAccountPages } from "../sign-in/pages.tsx";
import { useSocialSignIn } from "../sign-in/social.ts";
import { AccountMenu } from "../account/account-menu.tsx";
import { Paywall } from "../paywall/screen.tsx";
import { Page } from "../../ui/page.tsx";
import { SiteFooter } from "../../site-footer.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { onboardingScene } from "./scenes.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryNudge } from "./try-list.tsx";

const route = getRouteApi("/welcome");

function OnboardingPaywall({ complete, progress }: PaywallProps<TastikOnboarding>) {
  return <Paywall onSubscribed={complete} progress={progress} />;
}

function ConfirmEmail({ progress }: ConfirmProps) {
  const pages = useAccountPages();
  const router = useRouter();
  const session = useSession();
  const resendVerification = useResendVerification();
  const signOut = useSignOut();
  useWhenReady(session.data?.account.emailVerified ? "confirmed" : undefined, () => {
    void router.invalidate();
  });
  return (
    <VerifyEmailScreen
      pages={pages}
      session={session}
      resendVerification={resendVerification}
      signOut={signOut}
      onSignedOut={() => void router.invalidate()}
      progress={progress}
    />
  );
}

function SaveList({ choose, mode, onModeChange }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const pages = useAccountPages();
  const router = useRouter();
  const social = useSocialSignIn("/welcome");
  const signIn = useSignIn();
  const signUp = useSignUp();
  const verifyTwoFactor = useVerifyTwoFactor();
  const [askingForCode, setAskingForCode] = useState(false);
  const onSignedIn = () => void router.invalidate();
  const switchForm = (to: typeof mode) => {
    if (signIn.isError) signIn.reset();
    if (signUp.isError) signUp.reset();
    onModeChange(to);
  };
  const switchTo = (to: typeof mode, label: string) => (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="w-fit"
      onClick={() => switchForm(to)}
    >
      {label}
    </Button>
  );
  if (askingForCode) {
    return (
      <TwoStepCodeForm
        product={pages.product}
        verifyTwoFactor={verifyTwoFactor}
        onSignedIn={onSignedIn}
      />
    );
  }
  return (
    <div className="grid gap-4">
      {mode === "signIn" ? (
        <SignInForm
          pages={pages}
          signIn={signIn}
          social={social}
          onStart={choose}
          onSignedIn={onSignedIn}
          onCodeNeeded={() => setAskingForCode(true)}
        />
      ) : (
        <SignUpForm
          product={pages.product}
          signUp={signUp}
          onSignedIn={onSignedIn}
          social={social}
          onStart={choose}
        />
      )}
      {mode === "signIn"
        ? switchTo("signUp", t("signIn.toSignUp"))
        : switchTo("signIn", t("signUp.toSignIn"))}
    </div>
  );
}

function FirstRun({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const { onboarding, firstRunAccount } = route.useRouteContext();
  const router = useRouter();
  const tried = useTriedLists();

  return (
    <Page
      header={
        <AppHeader
          homeLabel={t("app.home")}
          account={firstRunAccount === "unconfirmed" ? null : <AccountMenu />}
        />
      }
      footer={<SiteFooter />}
      title={null}
      wide
      stage
    >
      <OnboardingFlow
        flow={tastikOnboarding}
        copy={onboardingCopy(t)}
        scene={onboardingScene}
        OptionMark={AnswerMark}
        Demo={TryNudge}
        stepDone={(step, answers) => step !== "demo" || tried(firstListName(answers))}
        Reveal={StarterListEditor}
        Account={SaveList}
        Confirm={ConfirmEmail}
        confirming={firstRunAccount === "unconfirmed"}
        Paywall={OnboardingPaywall}
        saved={saved}
        onSave={(journey) => void onboarding.save(journey)}
        accountReady={firstRunAccount === "ready"}
        onSignIn={() => void router.navigate({ to: "/sign-in" })}
        onEvent={(event) => analytics.onboarding(event)}
        onComplete={() =>
          void onboarding.forget().then(() => router.navigate({ to: "/", replace: true }))
        }
      />
    </Page>
  );
}

export function OnboardingScreen() {
  const { onboarding } = route.useRouteContext();
  const saved = useKeptOnDevice(onboarding);
  if (saved === undefined) return null;
  return (
    <TryListProvider>
      <FirstRun saved={saved} />
    </TryListProvider>
  );
}
