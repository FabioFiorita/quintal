import { defineOnboarding } from "../contracts/index.ts";
import type { OnboardingCopy } from "../contracts/screen.ts";

export const exampleFlow = defineOnboarding({
  id: "example_first_run",
  skippable: true,
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "demo", id: "demo" },
    { kind: "question", id: "goal", choice: "one", options: ["groceries", "packing", "chores"] },
    { kind: "tip", id: "goal_tip" },
    {
      kind: "question",
      id: "shared_with",
      choice: "many",
      options: ["partner", "family", "friends"],
      max: 2,
    },
    { kind: "progress", id: "building", milliseconds: 2000 },
    { kind: "reveal", id: "first_list" },
    { kind: "account", id: "save_list" },
    { kind: "paywall", id: "paywall" },
  ],
});

export type ExampleLocale = "en" | "pt-BR";

export const exampleCopy: Record<ExampleLocale, OnboardingCopy<typeof exampleFlow>> = {
  en: {
    start: "Get started",
    signIn: "I already have an account",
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
      goal_tip: { title: "Good pick", lead: "Most people start with one list." },
      shared_with: {
        title: "Who shares it with you?",
        lead: "Pick up to two.",
        options: { partner: "Partner", family: "Family", friends: "Friends" },
      },
      building: ({ goal }) => ({
        title: `Making your ${goal?.[0] ?? "first"} list`,
        lines: ["Picking the first items", "Sorting them"],
      }),
      first_list: { title: "Your first list is ready", action: "Keep this list" },
      save_list: {
        title: "Save your list",
        lead: "Create your account to keep it.",
        signIn: { title: "Sign in to save your list", lead: "Keep it on every device." },
      },
    },
  },
  "pt-BR": {
    start: "Começar",
    signIn: "Já tenho conta",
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
      goal_tip: { title: "Boa escolha", lead: "Quase todo mundo começa com uma lista." },
      shared_with: {
        title: "Quem divide com você?",
        lead: "Escolha até duas.",
        options: { partner: "Parceiro", family: "Família", friends: "Amigos" },
      },
      building: ({ goal }) => ({
        title: `Montando sua lista de ${goal?.[0] ?? "começo"}`,
        lines: ["Escolhendo os primeiros itens", "Organizando"],
      }),
      first_list: { title: "Sua primeira lista está pronta", action: "Guardar esta lista" },
      save_list: {
        title: "Salve sua lista",
        lead: "Crie sua conta para guardá-la.",
        signIn: { title: "Entre para salvar sua lista", lead: "Tenha a lista em todo aparelho." },
      },
    },
  },
};
