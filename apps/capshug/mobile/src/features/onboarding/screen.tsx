import { phoneOnboarding, useEntry, useSavedOnboarding } from "@quintal/phone";
import { firstRunFlow } from "@capshug/client";
import { doseVerb } from "@capshug/contracts";
import { useSignOuts } from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import { Loading, useLanguage } from "../../ui/index.ts";
import { CreateAccountForm, VerifyEmailScreen } from "../account/screens.tsx";
import { PaywallScreen } from "../paywall/screens.ts";
import { onboardingCopy } from "./copy.ts";
import { useFirstMedicineKept } from "./first-medicine.ts";
import { FirstRunProvider, useFirstRun } from "./first-run.tsx";
import { firstRunScenes } from "./scenes.tsx";
import { useShowing } from "./showing.ts";
import { AnswerOption, FirstRunForm, FirstRunReveal, TakeNudge } from "./steps.tsx";
import { WelcomeBackScreen } from "./welcome-back.tsx";

export function OnboardingScreen() {
  const { t } = useLanguage();
  const saved = useSavedOnboarding();
  const kept = useFirstMedicineKept();
  const { ready, welcomesBack } = useEntry();
  const signOuts = useSignOuts(ready);
  if (welcomesBack) return <WelcomeBackScreen />;
  if (saved === undefined || kept === undefined) return <Loading label={t("app.title")} />;
  return (
    <FirstRunProvider key={signOuts} kept={kept}>
      <FirstRunJourney saved={saved} />
    </FirstRunProvider>
  );
}

const OnboardingFlow = phoneOnboarding({ CreateAccountForm, VerifyEmailScreen, PaywallScreen });

function FirstRunJourney({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const run = useFirstRun();
  const showing = useShowing();
  const copy = onboardingCopy(t, {
    repetition: showing.repetition,
    time: showing.next ? showing.writeTime(showing.next) : null,
    manyTimes: showing.repetition === "every_few_hours" || showing.times.length > 1,
    taken: run.taken,
    counted: showing.stock !== null,
    verb: doseVerb(run.draft.form),
    unit: run.draft.unit,
    caredFor: run.caredFor,
  });
  return (
    <OnboardingFlow
      flow={firstRunFlow}
      copy={copy}
      scenes={firstRunScenes}
      OptionMark={AnswerOption}
      Form={FirstRunForm}
      stepDone={run.done}
      leftOut={showing.repetition === "when_needed" ? ["times"] : []}
      Demo={TakeNudge}
      Reveal={FirstRunReveal}
      saved={saved}
    />
  );
}
