import type { ComponentType, ReactNode } from "react";
import type { OnboardingEvent } from "./events.ts";
import type { foundUsQuestion } from "./found-us.ts";
import type { AccountState } from "./journey.ts";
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
  readonly action?: string;
}

type StepIn<Of extends Flow> = Of["steps"][number];

type StepWords<Step> = Step extends {
  kind: "question";
  options: readonly (infer Option extends string)[];
}
  ? Words & {
      readonly options: Readonly<Record<Option, string>>;
      readonly replies?: Readonly<Partial<Record<Option, string>>>;
    }
  : Step extends { kind: "progress" }
    ? Words & { readonly lines: readonly string[] }
    : Step extends { kind: "account" }
      ? Words & { readonly signIn: Words }
      : Words;

export type OnboardingCopy<Of extends Flow> = {
  readonly problem: (problem: AnswerProblem, limits: { min: number; max: number }) => string;
  readonly steps: {
    readonly [
      Step in Exclude<
        StepIn<Of>,
        { kind: "paywall" | "confirm" } | typeof foundUsQuestion
      > as Step["id"]
    ]: StepWords<Step> | ((answers: Partial<OnboardingAnswers<Of>>) => StepWords<Step>);
  };
} & (Of extends { skippable: true } ? { readonly skip: string } : unknown);

export interface RevealProps<Of extends Flow> {
  answers: OnboardingAnswers<Of>;
}

export interface PaywallProps<Of extends Flow> {
  answers: Partial<OnboardingAnswers<Of>>;
  complete: () => void;
}

export interface ConfirmProps {
  progress: ReactNode;
}

export type AccountMode = "signUp" | "signIn";

export interface AccountProps<Of extends Flow> {
  answers: Partial<OnboardingAnswers<Of>>;
  choose: (method: AccountMethod) => void;
  mode: AccountMode;
  onModeChange: (mode: AccountMode) => void;
}

type FormId<Of extends Flow> = Extract<StepIn<Of>, { kind: "form" }>["id"];
type HeldId<Of extends Flow> = Extract<StepIn<Of>, { kind: "form" | "demo" }>["id"];

export interface DemoProps<Of extends Flow = Flow> {
  checked: boolean;
  answers: Partial<OnboardingAnswers<Of>>;
}

export interface FormProps<Of extends Flow> {
  step: FormId<Of>;
  answers: Partial<OnboardingAnswers<Of>>;
  checked: boolean;
}

export interface SceneProps<Of extends Flow> {
  answers: Partial<OnboardingAnswers<Of>>;
}

export interface OptionMarkProps<Of extends Flow> {
  step: Extract<StepIn<Of>, { kind: "question" }>["id"];
  option: string;
  picked: boolean;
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

type Slots<Of extends Flow, Plans> = {
  Paywall: ComponentType<Plans>;
  Account: ComponentType<AccountProps<Of>>;
} & (Has<Of, "tip"> extends true ? { Tip?: ComponentType<TipProps<Of>> } : unknown) &
  (Has<Of, "demo"> extends true
    ? {
        Demo: ComponentType<DemoProps<Of>>;
        stepDone?: (step: HeldId<Of>, answers: Partial<OnboardingAnswers<Of>>) => boolean;
      }
    : unknown) &
  (Has<Of, "reveal"> extends true ? { Reveal: ComponentType<RevealProps<Of>> } : unknown) &
  (Has<Of, "confirm"> extends true
    ? {
        Confirm: ComponentType<ConfirmProps>;
        confirming: boolean;
      }
    : unknown) &
  (Has<Of, "form"> extends true
    ? {
        Form: ComponentType<FormProps<Of>>;
        stepDone: (step: HeldId<Of>, answers: Partial<OnboardingAnswers<Of>>) => boolean;
      }
    : unknown) & {
    /** The picture above a step's title, for the steps that have one. */
    scenes?: { readonly [Step in StepIn<Of>["id"]]?: ComponentType<SceneProps<Of>> };
    OptionMark?: ComponentType<OptionMarkProps<Of>>;
    leftOut?: readonly StepIn<Of>["id"][];
  };

export type OnboardingFlowProps<Of extends Flow, Plans = PaywallProps<Of>> = {
  flow: Of;
  copy: OnboardingCopy<Of>;
  onEvent: (event: OnboardingEvent) => void;
  onComplete: (answers: Partial<OnboardingAnswers<Of>>) => void;
  saved: SavedJourney | null | undefined;
  onSave: (saved: SavedJourney) => void;
  accountReady: boolean;
  onSignIn: () => void;
} & Slots<Of, Plans>;

export interface StepCopy extends Words {
  readonly signIn?: Words;
  readonly options?: Readonly<Record<string, string>>;
  readonly replies?: Readonly<Partial<Record<string, string>>>;
  readonly lines?: readonly string[];
}

export interface AppCopy {
  readonly skip?: string;
  readonly problem: (problem: AnswerProblem, limits: { min: number; max: number }) => string;
  readonly steps: Readonly<Record<string, StepCopy | ((answers: Answers) => StepCopy)>>;
}

export interface Copy extends AppCopy {
  readonly start: string;
  readonly signIn: string;
  readonly continue: string;
  readonly back: string;
  readonly position: (position: number, count: number) => string;
}

export interface AnySlots {
  Paywall: ComponentType<{ answers: Answers; complete: () => void; progress?: ReactNode }>;
  Account: ComponentType<{
    answers: Partial<Answers>;
    choose: (method: AccountMethod) => void;
    mode: AccountMode;
    onModeChange: (mode: AccountMode) => void;
  }>;
  Tip?: ComponentType<{ step: string; answers: Partial<Answers> }>;
  Demo?: ComponentType<{ checked: boolean; answers: Partial<Answers> }>;
  Reveal?: ComponentType<{ answers: Answers }>;
  Confirm?: ComponentType<ConfirmProps>;
  confirming?: boolean;
  Form?: ComponentType<{ step: string; answers: Partial<Answers>; checked: boolean }>;
  stepDone?: (step: string, answers: Answers) => boolean;
  scenes?: { readonly [step: string]: ComponentType<{ answers: Partial<Answers> }> | undefined };
  OptionMark?: ComponentType<{ step: string; option: string; picked: boolean }>;
  leftOut?: readonly string[];
}

interface LooseProps extends AnySlots {
  flow: Flow;
  copy: AppCopy;
  onEvent: (event: OnboardingEvent) => void;
  onComplete: (answers: Answers) => void;
  saved: SavedJourney | null | undefined;
  onSave: (saved: SavedJourney) => void;
  accountReady: boolean;
  onSignIn: () => void;
}

interface LooseFlow extends Omit<LooseProps, keyof AnySlots | "accountReady"> {
  slots: AnySlots;
  account: AccountState;
}

export function looseProps<Of extends Flow, Plans>(
  props: OnboardingFlowProps<Of, Plans>,
): LooseFlow;
export function looseProps(props: LooseProps): LooseFlow {
  const account: AccountState = props.accountReady
    ? "ready"
    : props.confirming
      ? "unconfirmed"
      : "none";
  return {
    flow: props.flow,
    copy: props.copy,
    slots: props,
    onEvent: props.onEvent,
    onComplete: props.onComplete,
    saved: props.saved,
    onSave: props.onSave,
    account,
    onSignIn: props.onSignIn,
  };
}

export function wordsFor(copy: Copy, step: string, answers: Answers): StepCopy {
  const words = copy.steps[step];
  if (!words) throw new Error(`The onboarding copy has no words for step ${step}.`);
  return typeof words === "function" ? words(answers) : words;
}

export function headingFor(words: StepCopy, mode: AccountMode): Words {
  return mode === "signIn" && words.signIn ? words.signIn : words;
}

export function optionsFor(words: StepCopy, step: QuestionStep) {
  return step.options.map((value) => {
    const label = words.options?.[value];
    if (label === undefined) {
      throw new Error(`The onboarding copy has no label for ${step.id} option ${value}.`);
    }
    const reply = words.replies?.[value];
    return reply === undefined ? { value, label } : { value, label, reply };
  });
}
