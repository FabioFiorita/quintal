import type { ComponentType } from "react";
import type { OnboardingEvent } from "./events.ts";
import type {
  AccountMethod,
  AnswerProblem,
  Answers,
  OnboardingAnswers,
  OnboardingFlow as Flow,
  QuestionStep,
  SavedJourney,
} from "./flow.ts";

interface Words {
  readonly title: string;
  readonly lead?: string;
}

type StepIn<Of extends Flow> = Of["steps"][number];

type StepWords<Step> = Step extends {
  kind: "question";
  options: readonly (infer Option extends string)[];
}
  ? Words & { readonly options: Readonly<Record<Option, string>> }
  : Step extends { kind: "progress" }
    ? Words & { readonly lines: readonly string[] }
    : Words;

export type OnboardingCopy<Of extends Flow> = {
  readonly start: string;
  readonly signIn: { readonly prompt: string; readonly link: string };
  readonly continue: string;
  readonly back: string;
  readonly position: (position: number, count: number) => string;
  readonly problem: (problem: AnswerProblem, limits: { min: number; max: number }) => string;
  readonly steps: {
    readonly [Step in Exclude<StepIn<Of>, { kind: "paywall" }> as Step["id"]]: StepWords<Step>;
  };
} & (Of extends { skippable: true } ? { readonly skip: string } : unknown);

export interface RevealProps<Of extends Flow> {
  answers: OnboardingAnswers<Of>;
}

export interface PaywallProps<Of extends Flow> {
  answers: Partial<OnboardingAnswers<Of>>;
  complete: () => void;
}

export interface AccountProps<Of extends Flow> {
  answers: Partial<OnboardingAnswers<Of>>;
  /** Call when the person starts signing in one way, before any screen or browser it opens. */
  choose: (method: AccountMethod) => void;
}

export interface TipProps<Of extends Flow> {
  step: Extract<StepIn<Of>, { kind: "tip" }>["id"];
  answers: Partial<OnboardingAnswers<Of>>;
}

type Has<Of extends Flow, Kind extends string> = [Extract<StepIn<Of>, { kind: Kind }>] extends [
  never,
]
  ? false
  : true;

type Slots<Of extends Flow> = {
  Paywall: ComponentType<PaywallProps<Of>>;
  Account: ComponentType<AccountProps<Of>>;
} & (Has<Of, "tip"> extends true ? { Tip?: ComponentType<TipProps<Of>> } : unknown) &
  (Has<Of, "promise"> extends true ? { Promise?: ComponentType } : unknown) &
  (Has<Of, "demo"> extends true ? { Demo: ComponentType } : unknown) &
  (Has<Of, "reveal"> extends true ? { Reveal: ComponentType<RevealProps<Of>> } : unknown);

export type OnboardingFlowProps<Of extends Flow> = {
  flow: Of;
  copy: OnboardingCopy<Of>;
  onEvent: (event: OnboardingEvent) => void;
  onComplete: (answers: Partial<OnboardingAnswers<Of>>) => void;
  /** Where this device left the flow, from onboardingOnDevice. */
  saved: SavedJourney | null | undefined;
  onSave: (saved: SavedJourney) => void;
  /** An account exists on this device, so the account step moves on to the paywall. */
  signedIn: boolean;
  /** The quiet link on the first step, for people who already have an account or an invitation. */
  onSignIn: () => void;
} & Slots<Of>;

export interface StepCopy extends Words {
  readonly options?: Readonly<Record<string, string>>;
  readonly lines?: readonly string[];
}

export interface Copy {
  readonly start: string;
  readonly signIn: { readonly prompt: string; readonly link: string };
  readonly continue: string;
  readonly back: string;
  readonly skip?: string;
  readonly position: (position: number, count: number) => string;
  readonly problem: (problem: AnswerProblem, limits: { min: number; max: number }) => string;
  readonly steps: Readonly<Record<string, StepCopy>>;
}

export interface AnySlots {
  Paywall: ComponentType<{ answers: Answers; complete: () => void }>;
  Account: ComponentType<{ answers: Answers; choose: (method: AccountMethod) => void }>;
  Tip?: ComponentType<{ step: string; answers: Answers }>;
  Promise?: ComponentType;
  Demo?: ComponentType;
  Reveal?: ComponentType<{ answers: Answers }>;
}

export function looseProps<Of extends Flow>(props: OnboardingFlowProps<Of>) {
  return {
    flow: props.flow as Flow,
    copy: props.copy as Copy,
    slots: props as unknown as AnySlots,
    onEvent: props.onEvent,
    onComplete: props.onComplete as (answers: Answers) => void,
    saved: props.saved,
    onSave: props.onSave,
    signedIn: props.signedIn,
    onSignIn: props.onSignIn,
  };
}

export function wordsFor(copy: Copy, step: string) {
  const words = copy.steps[step];
  if (!words) throw new Error(`The onboarding copy has no words for step ${step}.`);
  return words;
}

export function optionsFor(words: StepCopy, step: QuestionStep) {
  return step.options.map((value) => {
    const label = words.options?.[value];
    if (label === undefined) {
      throw new Error(`The onboarding copy has no label for ${step.id} option ${value}.`);
    }
    return { value, label };
  });
}
