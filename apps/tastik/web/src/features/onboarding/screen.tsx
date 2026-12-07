import { OnboardingFlow, type PaywallProps } from "@quintal/onboarding/web";
import { useReportOnce } from "@quintal/ui/web";
import { onboardingCopy, tastikOnboarding, type TastikOnboarding } from "@tastik/client";
import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { AppHeader } from "../../ui/app-header.tsx";
import { AccountMenu } from "../account/account-menu.tsx";
import { Page } from "../../ui/page.tsx";
import { SiteFooter } from "../../site-footer.tsx";
import { OnboardingDemo } from "./demo.tsx";
import { EveryList } from "./every-list.tsx";
import { StarterListPreview } from "./starter-list.tsx";

const route = getRouteApi("/_signedIn/welcome");

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const { onboarding } = route.useRouteContext();
  const router = useRouter();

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
        Reveal={StarterListPreview}
        Paywall={OnToPaywall}
        onEvent={(event) => analytics.onboarding(event)}
        onComplete={() =>
          void onboarding.finish().then(() => router.navigate({ to: "/subscribe", replace: true }))
        }
      />
    </Page>
  );
}
