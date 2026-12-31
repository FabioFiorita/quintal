import type { PaywallProps } from "@quintal/onboarding/web";
import {
  onboardingCopy,
  tastikOnboarding,
  TryListProvider,
  useFirstRunStepDone,
  type TastikOnboarding,
} from "@tastik/client";
import { getRouteApi } from "@tanstack/react-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../language.tsx";
import { AppHeader } from "../../ui/app-header.tsx";
import { HeaderAccountMenu } from "../account/header-menu.tsx";
import { Paywall } from "../paywall/screen.tsx";
import { Page } from "../../ui/page.tsx";
import { SiteFooter } from "../../site-footer.tsx";
import { Onboarding } from "./account.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { InvitedScreen } from "./invited.tsx";
import { PromiseLoop } from "./promise-loop.tsx";
import { SettingUpScene } from "./setting-up.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryListScene } from "./try-list.tsx";

const route = getRouteApi("/welcome");
const onboardingScenes = { promise: PromiseLoop, demo: TryListScene, setting_up: SettingUpScene };

export function OnboardingScreen() {
  const { firstRunAccount } = route.useRouteContext();
  const { invited } = route.useSearch();
  if (invited && firstRunAccount === "none") return <InvitedScreen />;
  return (
    <TryListProvider>
      <FirstRun />
    </TryListProvider>
  );
}

function OnboardingPaywall({ complete, progress }: PaywallProps<TastikOnboarding>) {
  return <Paywall onSubscribed={complete} progress={progress} />;
}

function FirstRun() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const { onboarding, firstRunAccount } = route.useRouteContext();
  const stepDone = useFirstRunStepDone();

  return (
    <Page
      header={
        <AppHeader
          homeLabel={t("app.home")}
          account={firstRunAccount === "unconfirmed" ? null : <HeaderAccountMenu />}
        />
      }
      footer={<SiteFooter />}
      title={null}
      wide
      stage
    >
      <Onboarding
        flow={tastikOnboarding}
        copy={onboardingCopy(t)}
        scenes={onboardingScenes}
        OptionMark={AnswerMark}
        stepDone={stepDone}
        Reveal={StarterListEditor}
        Paywall={OnboardingPaywall}
        onboarding={onboarding}
        firstRunAccount={firstRunAccount}
        record={({ event, properties }) => analytics.record(event, properties)}
      />
    </Page>
  );
}
