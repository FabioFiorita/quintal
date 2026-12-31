import {
  answerMark,
  onboardingCopy,
  porcelain,
  porcelainOnboarding,
  TryReviewProvider,
  useFirstRunStepDone,
} from "@porcelain/client";
import { webOnboarding } from "@quintal/web";
import { getRouteApi } from "@tanstack/react-router";
import { accountPages } from "@/features/account/pages.tsx";
import { useSocialSignIn } from "@/features/account/social.ts";
import { useLanguage } from "@/language.tsx";
import { GlyphMark } from "@/ui/glyph-mark.tsx";
import { Logo } from "@/ui/logo.tsx";
import { WindowStrip } from "@/ui/window-strip.tsx";
import { HowItGoes } from "./how-it-goes.tsx";
import { PromiseLoop } from "./promise-loop.tsx";
import { TryReviewScene } from "./try-review.tsx";

const route = getRouteApi("/welcome");
const AnswerMark = answerMark(GlyphMark);
const scenes = { promise: PromiseLoop, try_review: TryReviewScene };
const { Onboarding } = webOnboarding({
  account: porcelain,
  pages: accountPages,
  useSocialSignIn,
});

export function WelcomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 titlebar-inset:pt-8 sm:px-6">
      <WindowStrip />
      <header className="flex min-h-16 items-center gap-2.5 text-lg font-semibold">
        <Logo className="size-8" />
        Porcelain
      </header>
      <div className="grid flex-1 content-start pt-4 pb-12 sm:content-center sm:pt-8">
        <TryReviewProvider>
          <FirstRun />
        </TryReviewProvider>
      </div>
    </main>
  );
}

function FirstRun() {
  const { t } = useLanguage();
  const { analytics, onboarding, firstRunAccount } = route.useRouteContext();
  const stepDone = useFirstRunStepDone();
  return (
    <Onboarding
      flow={porcelainOnboarding}
      copy={onboardingCopy(t)}
      scenes={scenes}
      OptionMark={AnswerMark}
      stepDone={stepDone}
      Reveal={HowItGoes}
      onboarding={onboarding}
      firstRunAccount={firstRunAccount}
      record={({ event, properties }) => analytics.record(event, properties)}
    />
  );
}
