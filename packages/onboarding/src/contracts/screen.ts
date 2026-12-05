import type { ComponentType } from "react";
import type { OnboardingEvent } from "./events.ts";
import type {
  AnswerProblem,
  Answers,
  OnboardingAnswers,
  OnboardingFlow as Flow,
  QuestionStep,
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

type Has<Of extends Flow, Kind extends string> = [Extract<StepIn<Of>, { kind: Kind }>] extends [
  never,
]
  ? false
  : true;

type Slots<Of extends Flow> = { Paywall: ComponentType<PaywallProps<Of>> } & (Has<
  Of,
  "promise"
> extends true
  ? { Promise?: ComponentType }
  : unknown) &
  (Has<Of, "demo"> extends true ? { Demo: ComponentType } : unknown) &
  (Has<Of, "reveal"> extends true ? { Reveal: ComponentType<RevealProps<Of>> } : unknown);

export type OnboardingFlowProps<Of extends Flow> = {
  flow: Of;
  copy: OnboardingCopy<Of>;
  onEvent: (event: OnboardingEvent) => void;
  onComplete: (answers: Partial<OnboardingAnswers<Of>>) => void;
} & Slots<Of>;

export interface StepCopy extends Words {
  readonly options?: Readonly<Record<string, string>>;
  readonly lines?: readonly string[];
}

export interface Copy {
  readonly continue: string;
  readonly back: string;
  readonly skip?: string;
  readonly position: (position: number, count: number) => string;
  readonly problem: (problem: AnswerProblem, limits: { min: number; max: number }) => string;
  readonly steps: Readonly<Record<string, StepCopy>>;
}

export interface AnySlots {
  Paywall: ComponentType<{ answers: Answers; complete: () => void }>;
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
