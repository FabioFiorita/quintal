import { SignUpForm } from "@quintal/auth/web";
import { useSavedJourney } from "@quintal/onboarding/client";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/web";
import { useReportOnce } from "@quintal/ui/web";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import {
  onboardingCopy,
  tastikOnboarding,
  useSession,
  useSignUp,
  type TastikOnboarding,
} from "@tastik/client";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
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
import { StarterListPreview } from "./starter-list.tsx";

const route = getRouteApi("/welcome");

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

function SaveList({ choose }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const { product } = useAccountPages();
  const router = useRouter();
  return (
    <div className="grid gap-4">
      <SignUpForm
        product={product}
        signUp={useSignUp()}
        onSignedIn={() => void router.invalidate()}
        social={useSocialSignIn("/welcome")}
        onStart={choose}
      />
      <Link
        to="/sign-in"
        search={{ next: "/welcome" }}
        className={buttonVariants({ variant: "link", className: "w-fit px-0" })}
      >
        {t("signUp.toSignIn")}
      </Link>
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
