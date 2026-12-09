import type { SavedJourney } from "@quintal/onboarding/contracts";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/mobile";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useSession,
  useTriedLists,
  type TastikOnboarding,
} from "@tastik/client";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Loading,
  LoadingWhile,
  TallyDrawing,
  TextLink,
  useLanguage,
  useReportOnce,
} from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { useSavedOnboarding } from "./device.ts";
import { HowTastikHelps } from "./helps.tsx";
import { onboardingScene } from "./scenes.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryNudge } from "./try-list.tsx";

function OnToPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  useReportOnce("paywall", () => complete());
  return null;
}

function SaveList({ answers, choose }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const session = useSession();
  const router = useRouter();
  const { ready } = useEntry();
  return (
    <LoadingWhile
      waiting={session.data?.account.emailVerified === true && !ready}
      label={t("app.title")}
    >
      <View className="gap-6">
        <HowTastikHelps answers={answers} />
        <CreateAccountForm onStart={choose} />
        <TextLink
          label={t("onboarding.saveList.invitation")}
          onPress={() => router.navigate("/sign-in")}
        />
      </View>
    </LoadingWhile>
  );
}

function FirstRun({ saved }: { saved: SavedJourney | null }) {
  const { t } = useLanguage();
  const { analytics, onboarding } = useIntegrations();
  const router = useRouter();
  const { ready } = useEntry();
  const tried = useTriedLists();

  return (
    <OnboardingFlow
      flow={tastikOnboarding}
      copy={onboardingCopy(t)}
      scene={onboardingScene}
      OptionMark={AnswerMark}
      Demo={TryNudge}
      stepDone={(step, answers) => step !== "demo" || tried(firstListName(answers))}
      Progress={TallyDrawing}
      Reveal={StarterListEditor}
      Account={SaveList}
      Paywall={OnToPaywall}
      saved={saved}
      onSave={(journey) => void onboarding.save(journey)}
      accountReady={ready}
      onSignIn={() => router.navigate("/sign-in")}
      onEvent={(event) => analytics.onboarding(event)}
      onComplete={() => {
        void onboarding.forget();
        router.replace("/subscribe");
      }}
    />
  );
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const saved = useSavedOnboarding();
  if (saved === undefined) return <Loading label={t("app.title")} />;
  return (
    <TryListProvider>
      <FirstRun saved={saved} />
    </TryListProvider>
  );
}
