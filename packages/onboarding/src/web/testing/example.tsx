import { createTranslator } from "@quintal/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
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

const { LanguageProvider } = createLanguage(createTranslator(onboardingWording("Example")));

function Demo() {
  return <p>Demo list</p>;
}

function Tip({ step, answers }: TipProps<Flow>) {
  return <p>{`${step} for ${answers.goal?.join(",") ?? "nobody"}`}</p>;
}

function Reveal({ answers }: RevealProps<Flow>) {
  return <p>{`${answers.goal.join(",")} for ${answers.shared_with.join(" and ")}`}</p>;
}

function Account({ answers, choose, mode, onModeChange }: AccountProps<Flow>) {
  return (
    <>
      <p>{`Account for ${answers.goal?.join(",") ?? "nobody"}`}</p>
      <button type="button" onClick={() => choose("google")}>
        Continue with Google
      </button>
      <button type="button" onClick={() => onModeChange(mode === "signUp" ? "signIn" : "signUp")}>
        {mode === "signUp" ? "I already have an account" : "Create an account"}
      </button>
    </>
  );
}

function Paywall({ answers, complete, progress }: PaywallProps<Flow>) {
  return (
    <>
      {progress}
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

  return function show({
    locale = "en",
    saved = null,
  }: { locale?: ExampleLocale; saved?: SavedJourney | null } = {}) {
    const events: OnboardingEvent[] = [];
    const completions: unknown[] = [];
    const device = { saved, signIns: 0 };
    let opening = 0;
    function draw(signedIn: boolean) {
      state.root.render(
        <LanguageProvider locale={locale}>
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
          />
        </LanguageProvider>,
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
