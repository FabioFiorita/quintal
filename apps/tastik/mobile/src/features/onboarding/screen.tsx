import type { SavedJourney } from "@quintal/onboarding/contracts";
import { OnboardingFlow, type AccountProps, type PaywallProps } from "@quintal/onboarding/mobile";
import {
  onboardingCopy,
  tastikOnboarding,
  firstListName,
  TryListProvider,
  useRefreshSubscription,
  useSession,
  useTriedLists,
  type TastikOnboarding,
} from "@tastik/client";
import { Stack, useRouter } from "expo-router";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, Loading, LoadingWhile, useLanguage } from "../../ui/index.ts";
import { useEntry } from "../paywall/entry-gate.tsx";
import { AccountHeader, PaywallScreen } from "../paywall/screen.tsx";
import { AnswerMark } from "./answer-mark.tsx";
import { CreateAccountForm } from "../sign-in/screen.tsx";
import { useSavedOnboarding } from "./device.ts";
import { onboardingScene } from "./scenes.tsx";
import { StarterListEditor } from "./starter-list.tsx";
import { TryNudge } from "./try-list.tsx";

function OnboardingPaywall({ complete }: PaywallProps<TastikOnboarding>) {
  return <PaywallScreen accountHeader={false} onSubscribed={complete} />;
}

function SaveList({ choose }: AccountProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const session = useSession();
  const router = useRouter();
  const { ready } = useEntry();
  return (
    <LoadingWhile
      waiting={session.data?.account.emailVerified === true && !ready}
      label={t("app.title")}
    >
      <View className="gap-4">
        <CreateAccountForm onStart={choose} />
        <Button
          kind="secondary"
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
  const refresh = useRefreshSubscription();
  const tried = useTriedLists();

  return (
    <OnboardingFlow
      flow={tastikOnboarding}
      copy={onboardingCopy(t)}
      scene={onboardingScene}
      OptionMark={AnswerMark}
      Demo={TryNudge}
      stepDone={(step, answers) => step !== "demo" || tried(firstListName(answers))}
      Reveal={StarterListEditor}
      Account={SaveList}
      Paywall={OnboardingPaywall}
      saved={saved}
      onSave={(journey) => void onboarding.save(journey)}
      accountReady={ready}
      onSignIn={() => router.navigate("/sign-in")}
      onEvent={(event) => analytics.onboarding(event)}
      onComplete={() => {
        const forget = () => onboarding.forget();
        void refresh.mutateAsync().then(forget, forget);
      }}
    />
  );
}

export function OnboardingScreen() {
  const { t } = useLanguage();
  const saved = useSavedOnboarding();
  const signedIn = useSession().data != null;
  const headerForAccountWhileSignedIn = (
    <>
      <Stack.Screen options={{ headerShown: signedIn }} />
      {signedIn ? <AccountHeader /> : null}
    </>
  );
  if (saved === undefined) {
    return (
      <>
        {headerForAccountWhileSignedIn}
        <Loading label={t("app.title")} />
      </>
    );
  }
  return (
    <>
      {headerForAccountWhileSignedIn}
      <TryListProvider>
        <FirstRun saved={saved} />
      </TryListProvider>
    </>
  );
}
