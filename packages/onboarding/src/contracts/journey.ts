import { onboardingEvent, type OnboardingEvent } from "./events.ts";
import {
  answerProblem,
  type AnswerProblem,
  type Answers,
  type OnboardingFlow,
  type OnboardingStep,
} from "./flow.ts";

export interface Journey {
  readonly position: number;
  readonly answers: Answers;
  readonly enteredAt: number;
  readonly problem?: AnswerProblem;
  readonly failures: number;
  readonly finished: boolean;
}

export interface Move {
  readonly journey: Journey;
  readonly events: readonly OnboardingEvent[];
}

export function begin(): Journey {
  return { position: 0, answers: {}, enteredAt: 0, failures: 0, finished: false };
}

export function stepAt(flow: OnboardingFlow, position: number): OnboardingStep {
  const step = flow.steps[position];
  if (!step) throw new RangeError(`Onboarding ${flow.id} has no step at ${position}.`);
  return step;
}

export function opened(flow: OnboardingFlow): readonly OnboardingEvent[] {
  return [
    onboardingEvent("onboarding_started", { flow: flow.id, step_count: flow.steps.length }),
    viewed(flow, 0),
  ];
}

export function viewed(flow: OnboardingFlow, position: number): OnboardingEvent {
  const step = stepAt(flow, position);
  return onboardingEvent("onboarding_step_viewed", {
    flow: flow.id,
    step: step.id,
    kind: step.kind,
    position: position + 1,
    step_count: flow.steps.length,
  });
}

export function finish(flow: OnboardingFlow, journey: Journey): Move {
  if (journey.finished || stepAt(flow, journey.position).kind !== "paywall") {
    return { journey, events: [] };
  }
  return {
    journey: { ...journey, finished: true },
    events: [onboardingEvent("onboarding_completed", { flow: flow.id })],
  };
}

export function pick(journey: Journey, question: string, picked: readonly string[]): Journey {
  return { ...journey, answers: { ...journey.answers, [question]: picked }, problem: undefined };
}

export function next(flow: OnboardingFlow, journey: Journey, now: number): Move {
  const step = stepAt(flow, journey.position);
  if (step.kind === "paywall") return { journey, events: [] };
  const events: OnboardingEvent[] = [];
  if (step.kind === "question") {
    const problem = answerProblem(step, journey.answers[step.id] ?? []);
    if (problem) {
      return { journey: { ...journey, problem, failures: journey.failures + 1 }, events };
    }
    events.push(onboardingEvent("onboarding_question_answered", { flow: flow.id, step: step.id }));
  }
  const position = journey.position + 1;
  return {
    journey: { ...journey, position, enteredAt: now, problem: undefined },
    events: [...events, viewed(flow, position)],
  };
}

function previousPosition(flow: OnboardingFlow, journey: Journey) {
  if (stepAt(flow, journey.position).kind === "paywall") return undefined;
  for (let position = journey.position - 1; position >= 0; position -= 1) {
    if (stepAt(flow, position).kind !== "progress") return position;
  }
  return undefined;
}

export function canGoBack(flow: OnboardingFlow, journey: Journey) {
  return previousPosition(flow, journey) !== undefined;
}

export function back(flow: OnboardingFlow, journey: Journey, now: number): Move {
  const position = previousPosition(flow, journey);
  if (position === undefined) return { journey, events: [] };
  return {
    journey: { ...journey, position, enteredAt: now, problem: undefined },
    events: [viewed(flow, position)],
  };
}

export function skip(flow: OnboardingFlow, journey: Journey, now: number): Move {
  const step = stepAt(flow, journey.position);
  if (!flow.skippable || step.kind === "paywall") return { journey, events: [] };
  const paywall = flow.steps.length - 1;
  return {
    journey: { ...journey, position: paywall, enteredAt: now, problem: undefined },
    events: [
      onboardingEvent("onboarding_skipped", {
        flow: flow.id,
        step: step.id,
        position: journey.position + 1,
      }),
      viewed(flow, paywall),
    ],
  };
}

export function progressSchedule(milliseconds: number, lines: number, from: number) {
  const count = Math.max(lines, 1);
  const every = milliseconds / count;
  return {
    count,
    ticksAt: (now: number) => Math.min(count, Math.max(0, Math.floor((now - from) / every))),
    nextAt: (ticks: number) => (ticks < count ? from + (ticks + 1) * every : null),
  };
}
