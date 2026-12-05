import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { Pressable, Text } from "react-native";
import type { OnboardingEvent } from "../../contracts/index.ts";
import { exampleCopy, exampleFlow, type ExampleLocale } from "../../testing/example.ts";
import { OnboardingFlow, type PaywallProps, type RevealProps } from "../index.ts";

function Demo() {
  return <Text>Demo list</Text>;
}

function Reveal({ answers }: RevealProps<typeof exampleFlow>) {
  return <Text>{`${answers.goal.join(",")} for ${answers.shared_with.join(" and ")}`}</Text>;
}

function Paywall({ answers, complete }: PaywallProps<typeof exampleFlow>) {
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
  const { render } = useScreenRoot();

  return function show({ locale = "en" }: { locale?: ExampleLocale } = {}) {
    const events: OnboardingEvent[] = [];
    const completions: unknown[] = [];
    render(
      <OnboardingFlow
        flow={exampleFlow}
        copy={exampleCopy[locale]}
        Demo={Demo}
        Reveal={Reveal}
        Paywall={Paywall}
        onEvent={(event) => events.push(event)}
        onComplete={(answers) => completions.push(answers)}
      />,
    );
    return { events, completions };
  };
}
