import { SignInForm, SignUpForm, TwoStepCodeForm } from "@quintal/auth/web";
import { useSavedJourney } from "@quintal/onboarding/client";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/web";
import { useReportOnce } from "@quintal/ui/web";
import { Button } from "@quintal/ui/shadcn/button";
import {
  onboardingCopy,
  tastikOnboarding,
  useSession,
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
import { OnboardingDemo } from "./demo.tsx";
import { EveryList } from "./every-list.tsx";
import { HowTastikHelps } from "./helps.tsx";
import { StarterListPreview } from "./starter-list.tsx";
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

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const { onboarding } = route.useRouteContext();
  const saved = useSavedJourney(onboarding);
  const session = useSession();
  const router = useRouter();
  if (saved === undefined) return null;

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
        Promise={EveryList}
        Demo={OnboardingDemo}
        Progress={TallyDrawing}
        Reveal={StarterListPreview}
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
