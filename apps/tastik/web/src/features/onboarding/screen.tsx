import { VerifyEmailScreen } from "@quintal/auth/web";
import { useKeptOnDevice } from "@quintal/api/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  OnboardingFlow,
  type AccountProps,
  type ConfirmProps,
  type PaywallProps,
} from "@quintal/onboarding/web";
import { useWhenReady } from "@quintal/ui/web";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useResendVerification,
  useSession,
  useSignOut,
  useTriedLists,
  type TastikOnboarding,
} from "@tastik/client";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../language.tsx";
import { AppHeader } from "../../ui/app-header.tsx";
import { useAccountPages } from "../sign-in/pages.tsx";
import { AccountMenu } from "../account/account-menu.tsx";
import { Paywall } from "../paywall/screen.tsx";
import { Page } from "../../ui/page.tsx";
import { SiteFooter } from "../../site-footer.tsx";
import { OnboardingAccount } from "./account.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { InvitedScreen } from "./invited.tsx";
import { PromiseLoop } from "./promise-loop.tsx";
import { SettingUpScene } from "./setting-up.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryListScene, TryNudge } from "./try-list.tsx";

const route = getRouteApi("/welcome");
const onboardingScenes = { promise: PromiseLoop, demo: TryListScene, setting_up: SettingUpScene };

export function OnboardingScreen() {
  const { onboarding, firstRunAccount } = route.useRouteContext();
  const { invited } = route.useSearch();
  const saved = useKeptOnDevice(onboarding);
  if (invited && firstRunAccount === "none") return <InvitedScreen />;
  if (saved === undefined) return null;
  return (
    <TryListProvider>
      <FirstRun saved={saved} />
    </TryListProvider>
  );
}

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
  return (
    <OnboardingAccount
      onStart={choose}
      mode={mode}
      onModeChange={onModeChange}
      returnTo="/welcome"
    />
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
        scenes={onboardingScenes}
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
        onEvent={({ event, properties }) => analytics.record(event, properties)}
        onComplete={() =>
          void onboarding.forget().then(() => router.navigate({ to: "/", replace: true }))
        }
      />
    </Page>
  );
}
