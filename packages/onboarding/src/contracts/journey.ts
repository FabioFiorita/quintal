import { onboardingEvent, type OnboardingEvent } from "./events.ts";
import {
  answerProblem,
  savedJourneySchema,
  type AccountMethod,
  type AnswerProblem,
  type Answers,
  type OnboardingFlow,
  type OnboardingStep,
  type SavedJourney,
} from "./flow.ts";

export interface Journey {
  readonly position: number;
  readonly answers: Answers;
  readonly method?: AccountMethod;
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

function accountPosition(flow: OnboardingFlow) {
  return flow.steps.findIndex((step) => step.kind === "account");
}

/** What the device keeps between launches: where the person is, what they answered and how they chose to sign in. */
export function saved(flow: OnboardingFlow, journey: Journey): SavedJourney {
  return {
    step: stepAt(flow, journey.position).id,
    answers: journey.answers,
    ...(journey.method ? { method: journey.method } : {}),
  };
}

/**
 * Where a device that left the flow picks it up again. Unknown steps and answers that no longer
 * fit the flow are dropped, a question that lost its answer is asked again, and a signed-out
 * device never gets past the account step.
 */
export function resume(
  flow: OnboardingFlow,
  stored: unknown,
  { signedIn, now }: { signedIn: boolean; now: number },
): Journey {
  const parsed = savedJourneySchema.safeParse(stored);
  if (!parsed.success) return begin();
  const { step, answers, method } = parsed.data;
  let position = flow.steps.findIndex((candidate) => candidate.id === step);
  if (position < 0) return begin();
  const kept: Record<string, readonly string[]> = {};
  for (const [index, candidate] of flow.steps.entries()) {
    if (candidate.kind !== "question") continue;
    const picked = answers[candidate.id];
    if (picked && answerProblem(candidate, picked) === undefined) kept[candidate.id] = picked;
    else if (index < position) position = index;
  }
  if (!signedIn) position = Math.min(position, accountPosition(flow));
  return {
    ...begin(),
    position,
    answers: kept,
    enteredAt: now,
    ...(method ? { method } : {}),
  };
}

/** True when the device left the flow at the account step or later, so signing in picks it up there. */
export function reachedAccount(flow: OnboardingFlow, stored: unknown) {
  const parsed = savedJourneySchema.safeParse(stored);
  if (!parsed.success) return false;
  const position = flow.steps.findIndex((step) => step.id === parsed.data.step);
  return position >= accountPosition(flow);
}

export function opened(flow: OnboardingFlow, journey: Journey, resumed: boolean) {
  if (resumed) return [viewed(flow, journey.position)];
  return [
    onboardingEvent("onboarding_started", { flow: flow.id, step_count: flow.steps.length }),
    viewed(flow, journey.position),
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

/** The person started signing in one way. The device keeps it, since some ways leave the app. */
export function choose(journey: Journey, method: AccountMethod): Journey {
  return { ...journey, method };
}

/** An account exists now, so the account step is done and the paywall comes next. */
export function signedIn(flow: OnboardingFlow, journey: Journey, now: number): Move {
  const step = stepAt(flow, journey.position);
  if (step.kind !== "account") return { journey, events: [] };
  const position = journey.position + 1;
  return {
    journey: { ...journey, position, enteredAt: now, problem: undefined },
    events: [
      onboardingEvent("onboarding_account_completed", {
        flow: flow.id,
        step: step.id,
        ...(journey.method ? { method: journey.method } : {}),
      }),
      viewed(flow, position),
    ],
  };
}

export function next(flow: OnboardingFlow, journey: Journey, now: number): Move {
  const step = stepAt(flow, journey.position);
  if (step.kind === "paywall" || step.kind === "account") return { journey, events: [] };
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
  const account = accountPosition(flow);
  if (!flow.skippable || journey.position >= account) return { journey, events: [] };
  return {
    journey: { ...journey, position: account, enteredAt: now, problem: undefined },
    events: [
      onboardingEvent("onboarding_skipped", {
        flow: flow.id,
        step: step.id,
        position: journey.position + 1,
      }),
      viewed(flow, account),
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
