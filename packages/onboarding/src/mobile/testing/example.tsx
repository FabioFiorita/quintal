import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { Pressable, Text } from "react-native";
import type { OnboardingEvent, SavedJourney } from "../../contracts/index.ts";
import { onboardingWording } from "../../locales/index.ts";
import { exampleCopy, exampleFlow, type ExampleLocale } from "../../testing/example.ts";
import {
  OnboardingFlow,
  type AccountProps,
  type PaywallProps,
  type RevealProps,
  type TipProps,
} from "../index.ts";

type Flow = typeof exampleFlow;

function Demo() {
  return <Text>Demo list</Text>;
}

function Tip({ step, answers }: TipProps<Flow>) {
  return <Text>{`${step} for ${answers.goal?.join(",") ?? "nobody"}`}</Text>;
}

function Reveal({ answers }: RevealProps<Flow>) {
  return <Text>{`${answers.goal.join(",")} for ${answers.shared_with.join(" and ")}`}</Text>;
}

function Account({ answers, choose, mode, onModeChange }: AccountProps<Flow>) {
  const other = mode === "signUp" ? "I already have an account" : "Create an account";
  return (
    <>
      <Text>{`Account for ${answers.goal?.join(",") ?? "nobody"}`}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Apple"
        onPress={() => choose("apple")}
      >
        <Text>Continue with Apple</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={other}
        onPress={() => onModeChange(mode === "signUp" ? "signIn" : "signUp")}
      >
        <Text>{other}</Text>
      </Pressable>
    </>
  );
}

function Paywall({ answers, complete }: PaywallProps<Flow>) {
  return (
    <>
      <Text>{`Paywall for ${answers.goal?.join(",") ?? "nobody"}`}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Subscribe" onPress={complete}>
        <Text>Subscribe</Text>
      </Pressable>
    </>
  );
}

export function useExampleOnboarding() {
  const { render } = useScreenRoot(onboardingWording("Example"));

  return function show({
    locale = "en",
    saved = null,
  }: { locale?: ExampleLocale; saved?: SavedJourney | null } = {}) {
    const events: OnboardingEvent[] = [];
    const completions: unknown[] = [];
    const device = { saved, signIns: 0 };
    let opening = 0;
    function draw(signedIn: boolean) {
      render(
        <OnboardingFlow
          key={opening}
          flow={exampleFlow}
          copy={exampleCopy[locale]}
          Demo={Demo}
          Tip={Tip}
          Reveal={Reveal}
          Account={Account}
          Paywall={Paywall}
          saved={device.saved}
          onSave={(journey) => {
            device.saved = journey;
          }}
          accountReady={signedIn}
          onSignIn={() => {
            device.signIns += 1;
          }}
          onEvent={(event) => events.push(event)}
          onComplete={(answers) => completions.push(answers)}
        />,
        locale,
      );
    }
    draw(false);
    return {
      events,
      completions,
      device,
      signIn: () => draw(true),
      signOut: ({ forget }: { forget: boolean }) => {
        if (forget) device.saved = null;
        draw(false);
      },
      reopen: ({ signedIn = false }: { signedIn?: boolean } = {}) => {
        opening += 1;
        draw(signedIn);
      },
    };
  };
}
