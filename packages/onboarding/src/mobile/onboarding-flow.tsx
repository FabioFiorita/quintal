import {
  Button,
  Choice,
  FormScreen,
  Icon,
  MultiChoice,
  Text,
  TextLink,
  useRenderAgainAt,
  useReportOnce,
} from "@quintal/ui/mobile";
import { useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { View } from "react-native";
import {
  answerLimits,
  type AnswerProblem,
  type Answers,
  type OnboardingAnswers,
  type OnboardingEvent,
  type OnboardingFlow as Flow,
  type QuestionStep,
} from "../contracts/index.ts";
import {
  back,
  begin,
  canGoBack,
  finish,
  next,
  pick,
  skip,
  started,
  stepAt,
  viewed,
  type Journey,
  type Move,
} from "./journey.ts";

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
  "demo"
> extends true
  ? { Demo: ComponentType }
  : unknown) &
  (Has<Of, "reveal"> extends true ? { Reveal: ComponentType<RevealProps<Of>> } : unknown);

export type OnboardingFlowProps<Of extends Flow> = {
  flow: Of;
  copy: OnboardingCopy<Of>;
  onEvent: (event: OnboardingEvent) => void;
  onComplete: (answers: Partial<OnboardingAnswers<Of>>) => void;
} & Slots<Of>;

interface StepCopy extends Words {
  readonly options?: Readonly<Record<string, string>>;
  readonly lines?: readonly string[];
}

interface Copy {
  readonly continue: string;
  readonly back: string;
  readonly skip?: string;
  readonly position: (position: number, count: number) => string;
  readonly problem: (problem: AnswerProblem, limits: { min: number; max: number }) => string;
  readonly steps: Readonly<Record<string, StepCopy>>;
}

interface AnySlots {
  Paywall: ComponentType<{ answers: Answers; complete: () => void }>;
  Demo?: ComponentType;
  Reveal?: ComponentType<{ answers: Answers }>;
}

function wordsFor(copy: Copy, step: string) {
  const words = copy.steps[step];
  if (!words) throw new Error(`The onboarding copy has no words for step ${step}.`);
  return words;
}

function optionsFor(words: StepCopy, step: QuestionStep) {
  return step.options.map((value) => {
    const label = words.options?.[value];
    if (label === undefined) {
      throw new Error(`The onboarding copy has no label for ${step.id} option ${value}.`);
    }
    return { value, label };
  });
}

const subscribeNever = () => () => {};

function useTicks(from: number, every: number, count: number) {
  const ticks = useSyncExternalStore(subscribeNever, () =>
    Math.min(count, Math.floor((Date.now() - from) / every)),
  );
  useRenderAgainAt(ticks < count ? from + (ticks + 1) * every : null);
  return ticks;
}

function ProgressLines({
  lines,
  from,
  milliseconds,
  ready,
}: {
  lines: readonly string[];
  from: number;
  milliseconds: number;
  ready: ReactNode;
}) {
  const count = Math.max(lines.length, 1);
  const ticks = useTicks(from, milliseconds / count, count);
  return (
    <>
      <View className="gap-3">
        {lines.slice(0, ticks).map((line) => (
          <View key={line} className="flex-row items-center gap-3">
            <Icon name="check" tone="quiet" />
            <Text>{line}</Text>
          </View>
        ))}
      </View>
      {ticks === count ? ready : null}
    </>
  );
}

function StepBar({ position, count, label }: { position: number; count: number; label: string }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ text: label }}
      className="h-1.5 flex-1 flex-row gap-1"
    >
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          className={`flex-1 rounded-full ${index <= position ? "bg-primary" : "bg-muted"}`}
        />
      ))}
    </View>
  );
}

export function OnboardingFlow<const Of extends Flow>(props: OnboardingFlowProps<Of>) {
  const { flow, onEvent } = props;
  const copy = props.copy as Copy;
  const slots = props as unknown as AnySlots;
  const onComplete = props.onComplete as (answers: Answers) => void;
  const [journey, setJourney] = useState<Journey>(begin);
  useReportOnce(flow.id, () => {
    onEvent(started(flow));
  });
  useReportOnce(journey.position, (position) => {
    onEvent(viewed(flow, position));
  });

  function apply(move: Move) {
    setJourney(move.journey);
    for (const event of move.events) onEvent(event);
  }

  const step = stepAt(flow, journey.position);

  if (step.kind === "paywall") {
    const { Paywall } = slots;
    return (
      <Paywall
        answers={journey.answers}
        complete={() => {
          const move = finish(flow, journey);
          apply(move);
          if (move.events.length > 0) onComplete(journey.answers);
        }}
      />
    );
  }

  const words = wordsFor(copy, step.id);
  const steps = flow.steps.length - 1;
  const continueButton = (
    <Button label={copy.continue} onPress={() => apply(next(flow, journey, Date.now()))} />
  );

  function body() {
    switch (step.kind) {
      case "demo": {
        const { Demo } = slots;
        return Demo ? <Demo /> : null;
      }
      case "reveal": {
        const { Reveal } = slots;
        return Reveal ? <Reveal answers={journey.answers} /> : null;
      }
      case "question": {
        const options = optionsFor(words, step);
        const picked = journey.answers[step.id] ?? [];
        const choose = (values: readonly string[]) =>
          setJourney((current) => pick(current, step.id, values));
        return step.choice === "one" ? (
          <Choice
            label={words.title}
            options={options}
            value={picked[0] ?? ""}
            onChange={(value) => choose([value])}
          />
        ) : (
          <MultiChoice label={words.title} options={options} value={picked} onChange={choose} />
        );
      }
      default:
        return null;
    }
  }

  return (
    <FormScreen failedSaves={journey.failures}>
      <View className="min-h-10 flex-row items-center gap-4">
        {canGoBack(flow, journey) ? (
          <TextLink
            inline
            label={copy.back}
            onPress={() => setJourney(back(flow, journey, Date.now()))}
          />
        ) : null}
        <StepBar
          position={journey.position}
          count={steps}
          label={copy.position(journey.position + 1, steps)}
        />
      </View>
      <View className="gap-2">
        <Text variant="title">{words.title}</Text>
        {words.lead ? <Text variant="quiet">{words.lead}</Text> : null}
      </View>
      {body()}
      {journey.problem && step.kind === "question" ? (
        <Text variant="error">{copy.problem(journey.problem, answerLimits(step))}</Text>
      ) : null}
      {step.kind === "progress" ? (
        <ProgressLines
          key={journey.enteredAt}
          lines={words.lines ?? []}
          from={journey.enteredAt}
          milliseconds={step.milliseconds}
          ready={continueButton}
        />
      ) : (
        continueButton
      )}
      {flow.skippable && copy.skip ? (
        <TextLink label={copy.skip} onPress={() => apply(skip(flow, journey, Date.now()))} />
      ) : null}
    </FormScreen>
  );
}
