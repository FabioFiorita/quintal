import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { Pressable, Text } from "react-native";
import { defineOnboarding, type OnboardingEvent } from "../../contracts/index.ts";
import {
  OnboardingFlow,
  type OnboardingCopy,
  type PaywallProps,
  type RevealProps,
} from "../index.ts";

export const exampleFlow = defineOnboarding({
  id: "example_first_run",
  skippable: true,
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "demo", id: "demo" },
    { kind: "question", id: "goal", choice: "one", options: ["groceries", "packing", "chores"] },
    {
      kind: "question",
      id: "shared_with",
      choice: "many",
      options: ["partner", "family", "friends"],
      max: 2,
    },
    { kind: "progress", id: "building", milliseconds: 2000 },
    { kind: "reveal", id: "first_list" },
    { kind: "paywall", id: "paywall" },
  ],
});

type Locale = "en" | "pt-BR";

const copy: Record<Locale, OnboardingCopy<typeof exampleFlow>> = {
  en: {
    continue: "Continue",
    back: "Back",
    skip: "Skip",
    position: (position, count) => `Step ${position} of ${count}`,
    problem: (problem, { max }) =>
      ({
        missing: "Pick one to go on.",
        too_few: "Pick a few more.",
        too_many: `Pick up to ${max}.`,
        unknown_option: "Pick from the list.",
      })[problem],
    steps: {
      promise: { title: "Lists that keep up with you", lead: "Set up in a minute." },
      demo: { title: "Tick it and it moves" },
      goal: {
        title: "What's your first list for?",
        options: { groceries: "Groceries", packing: "Packing", chores: "Chores" },
      },
      shared_with: {
        title: "Who shares it with you?",
        lead: "Pick up to two.",
        options: { partner: "Partner", family: "Family", friends: "Friends" },
      },
      building: {
        title: "Making your list",
        lines: ["Picking the first items", "Sorting them"],
      },
      first_list: { title: "Your first list is ready" },
    },
  },
  "pt-BR": {
    continue: "Continuar",
    back: "Voltar",
    skip: "Pular",
    position: (position, count) => `Etapa ${position} de ${count}`,
    problem: (problem, { max }) =>
      ({
        missing: "Escolha uma para continuar.",
        too_few: "Escolha mais algumas.",
        too_many: `Escolha até ${max}.`,
        unknown_option: "Escolha da lista.",
      })[problem],
    steps: {
      promise: { title: "Listas que acompanham você", lead: "Pronto em um minuto." },
      demo: { title: "Marque e ela se move" },
      goal: {
        title: "Para que é sua primeira lista?",
        options: { groceries: "Mercado", packing: "Mala", chores: "Tarefas" },
      },
      shared_with: {
        title: "Quem divide com você?",
        lead: "Escolha até duas.",
        options: { partner: "Parceiro", family: "Família", friends: "Amigos" },
      },
      building: {
        title: "Montando sua lista",
        lines: ["Escolhendo os primeiros itens", "Organizando"],
      },
      first_list: { title: "Sua primeira lista está pronta" },
    },
  },
};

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

  return function show({ locale = "en" }: { locale?: Locale } = {}) {
    const events: OnboardingEvent[] = [];
    const completions: unknown[] = [];
    render(
      <OnboardingFlow
        flow={exampleFlow}
        copy={copy[locale]}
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
