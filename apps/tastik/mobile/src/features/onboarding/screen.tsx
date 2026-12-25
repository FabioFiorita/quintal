import { phoneOnboarding, useEntry, useSavedOnboarding } from "@quintal/phone";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useTriedLists,
  type TastikOnboarding,
} from "@tastik/client";
import { useLocalSearchParams } from "expo-router";
import type { ReactNode } from "react";
import { Loading, useLanguage } from "../../ui/index.ts";
import { CreateAccountForm, VerifyEmailScreen } from "../account/screens.tsx";
import { PaywallScreen } from "../paywall/screens.ts";
import { AnswerMark } from "./answer-mark.tsx";
import { InvitedScreen } from "./invited.tsx";
import { PromiseLoop } from "./promise-loop.tsx";
import { SettingUpScene } from "./setting-up.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryListScene, TryNudge } from "./try-list.tsx";
import { WelcomeBackScreen } from "./welcome-back.tsx";

const onboardingScenes = { promise: PromiseLoop, demo: TryListScene, setting_up: SettingUpScene };
const OnboardingFlow = phoneOnboarding({ CreateAccountForm, VerifyEmailScreen, PaywallScreen });

export function FirstRun({
  saved,
  settings,
  leftOut = [],
}: {
  saved: SavedJourney | null;
  settings?: ReactNode;
  leftOut?: readonly TastikOnboarding["steps"][number]["id"][];
}) {
  const { t } = useLanguage();
  const tried = useTriedLists();
  return (
    <OnboardingFlow
      flow={tastikOnboarding}
      copy={onboardingCopy(t)}
      scenes={onboardingScenes}
      OptionMark={AnswerMark}
      Demo={TryNudge}
      stepDone={(step, answers) => step !== "demo" || tried(firstListName(answers))}
      Reveal={StarterListEditor}
      saved={saved}
      settings={settings}
      leftOut={leftOut}
    />
  );
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const saved = useSavedOnboarding();
  const { signsIn, welcomesBack } = useEntry();
  const { invited } = useLocalSearchParams<{ invited?: string }>();
  if (signsIn && invited) return <InvitedScreen />;
  if (welcomesBack) return <WelcomeBackScreen />;
  if (saved === undefined) return <Loading label={t("app.title")} />;
  return (
    <TryListProvider>
      <FirstRun saved={saved} />
    </TryListProvider>
  );
}
