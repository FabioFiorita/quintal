import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import type { OnboardingEvent } from "../../contracts/index.ts";
import { exampleCopy, exampleFlow, type ExampleLocale } from "../../testing/example.ts";
import { OnboardingFlow, type PaywallProps, type RevealProps } from "../index.ts";

function Demo() {
  return <p>Demo list</p>;
}

function Reveal({ answers }: RevealProps<typeof exampleFlow>) {
  return <p>{`${answers.goal.join(",")} for ${answers.shared_with.join(" and ")}`}</p>;
}

function Paywall({ answers, complete }: PaywallProps<typeof exampleFlow>) {
  return (
    <>
      <p>{`Paywall for ${answers.goal?.join(",") ?? "nobody"}`}</p>
      <button type="button" onClick={complete}>
        Subscribe
      </button>
    </>
  );
}

export function useExampleOnboarding() {
  const state = {} as { root: Root; container: HTMLDivElement };

  beforeEach(() => {
    state.container = document.createElement("div");
    document.body.append(state.container);
    state.root = createRoot(state.container);
  });

  afterEach(() => {
    state.root.unmount();
    state.container.remove();
  });

  return function show({ locale = "en" }: { locale?: ExampleLocale } = {}) {
    const events: OnboardingEvent[] = [];
    const completions: unknown[] = [];
    state.root.render(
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
