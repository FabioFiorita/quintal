import {
  answerMark,
  onboardingCopy,
  porcelainOnboarding,
  TryReviewProvider,
  useFirstRunStepDone,
} from "@porcelain/client";
import { appOnboarding, useSavedOnboarding } from "@quintal/phone/app";
import { GlyphMark, Loading, useLanguage } from "../../ui/index.ts";
import { CreateAccountForm, VerifyEmailScreen } from "../account/screens.tsx";
import { HowItGoes } from "./how-it-goes.tsx";
import { PromiseLoop } from "./promise-loop.tsx";
import { TryReviewScene } from "./try-review.tsx";

const AnswerMark = answerMark(GlyphMark);
const scenes = { promise: PromiseLoop, try_review: TryReviewScene };
const OnboardingFlow = appOnboarding({ CreateAccountForm, VerifyEmailScreen });

export function OnboardingScreen() {
  const { t } = useLanguage();
  const saved = useSavedOnboarding();
  if (saved === undefined) return <Loading label={t("app.title")} />;
  return (
    <TryReviewProvider>
      <FirstRun saved={saved} />
    </TryReviewProvider>
  );
}

function FirstRun({ saved }: { saved: NonNullable<ReturnType<typeof useSavedOnboarding>> | null }) {
  const { t } = useLanguage();
  const stepDone = useFirstRunStepDone();
  return (
    <OnboardingFlow
      flow={porcelainOnboarding}
      copy={onboardingCopy(t)}
      scenes={scenes}
      OptionMark={AnswerMark}
      stepDone={stepDone}
      Reveal={HowItGoes}
      saved={saved}
    />
  );
}
