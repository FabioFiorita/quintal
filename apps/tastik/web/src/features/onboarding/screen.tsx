import { SignInForm, SignUpForm, TwoStepCodeForm } from "@quintal/auth/web";
import { useKeptOnDevice } from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/web";
import { useReportOnce } from "@quintal/ui/web";
import { Button } from "@quintal/ui/shadcn/button";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useSession,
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
import { Page } from "../../ui/page.tsx";
import { SiteFooter } from "../../site-footer.tsx";
import { HowTastikHelps } from "./helps.tsx";
import { onboardingScene } from "./scenes.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryNudge } from "./try-list.tsx";
import { TallyDrawing } from "../../ui/tally.tsx";

const route = getRouteApi("/welcome");

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

function SaveList({ answers, choose }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const pages = useAccountPages();
  const router = useRouter();
  const social = useSocialSignIn("/welcome");
  const signIn = useSignIn();
  const signUp = useSignUp();
  const verifyTwoFactor = useVerifyTwoFactor();
  const [form, setForm] = useState<"signUp" | "signIn" | "code">("signUp");
  const onSignedIn = () => void router.invalidate();
  const switchTo = (to: "signUp" | "signIn", label: string) => (
    <Button type="button" variant="link" className="w-fit px-0" onClick={() => setForm(to)}>
      {label}
    </Button>
  );
  if (form === "code") {
    return (
      <TwoStepCodeForm
        product={pages.product}
        verifyTwoFactor={verifyTwoFactor}
        onSignedIn={onSignedIn}
      />
    );
  }
  const invitation = (
    <Button
      type="button"
      variant="link"
      className="w-fit px-0"
      onClick={() => void router.navigate({ to: "/sign-in" })}
    >
      {t("onboarding.saveList.invitation")}
    </Button>
  );
  return (
    <div className="grid gap-6">
      <HowTastikHelps answers={answers} />
      <div className="grid gap-4">
        {form === "signIn" ? (
          <SignInForm
            pages={pages}
            signIn={signIn}
            social={social}
            onStart={choose}
            onSignedIn={onSignedIn}
            onCodeNeeded={() => setForm("code")}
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
        {form === "signIn"
          ? switchTo("signUp", t("signIn.toSignUp"))
          : switchTo("signIn", t("signUp.toSignIn"))}
        {invitation}
      </div>
    </div>
  );
}

function FirstRun({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const { onboarding } = route.useRouteContext();
  const session = useSession();
  const router = useRouter();
  const tried = useTriedLists();

  return (
    <Page
      header={<AppHeader homeLabel={t("app.home")} account={<AccountMenu />} />}
      footer={<SiteFooter />}
      title={null}
      wide
      stage
    >
      <OnboardingFlow
        flow={tastikOnboarding}
        copy={onboardingCopy(t)}
        scene={onboardingScene}
        Demo={TryNudge}
        stepDone={(step, answers) => step !== "demo" || tried(firstListName(answers))}
        Progress={TallyDrawing}
        Reveal={StarterListEditor}
        Account={SaveList}
        Paywall={OnToPaywall}
        saved={saved}
        onSave={(journey) => void onboarding.save(journey)}
        accountReady={session.data?.account.emailVerified === true}
        onSignIn={() => void router.navigate({ to: "/sign-in" })}
        onEvent={(event) => analytics.onboarding(event)}
        onComplete={() =>
          void onboarding.forget().then(() => router.navigate({ to: "/subscribe", replace: true }))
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
