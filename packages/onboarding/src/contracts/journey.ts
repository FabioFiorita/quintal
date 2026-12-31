import { onboardingEvent, type OnboardingEvent } from "./events.ts";
import { foundUsQuestion, isFoundUs } from "./found-us.ts";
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
  readonly checked: boolean;
  readonly failures: number;
  readonly finished: boolean;
}

export type LeftOut = readonly string[];

export type AccountState = "none" | "unconfirmed" | "ready";

export interface Moving {
  readonly leftOut?: LeftOut;
  readonly ready?: boolean;
}

export interface Move {
  readonly journey: Journey;
  readonly events: readonly OnboardingEvent[];
}

export function begin(): Journey {
  return { position: 0, answers: {}, enteredAt: 0, checked: false, failures: 0, finished: false };
}

export function stepAt(flow: OnboardingFlow, position: number): OnboardingStep {
  const step = flow.steps[position];
  if (!step) throw new RangeError(`Onboarding ${flow.id} has no step at ${position}.`);
  return step;
}

function accountPosition(flow: OnboardingFlow) {
  return flow.steps.findIndex((step) => step.kind === "account");
}

function confirmPosition(flow: OnboardingFlow) {
  const position = flow.steps.findIndex((step) => step.kind === "confirm");
  return position < 0 ? undefined : position;
}

export function saved(flow: OnboardingFlow, journey: Journey): SavedJourney {
  return {
    step: stepAt(flow, journey.position).id,
    answers: journey.answers,
    ...(journey.method ? { method: journey.method } : {}),
  };
}

function shownFrom(flow: OnboardingFlow, position: number, leftOut: LeftOut) {
  let shown = position;
  while (shown < flow.steps.length - 1 && leftOut.includes(stepAt(flow, shown).id)) shown += 1;
  return shown;
}

function keptAnswers(
  flow: OnboardingFlow,
  answers: Answers,
  position: number,
  done: (step: string) => boolean,
) {
  const kept: Record<string, readonly string[]> = {};
  let earliest = position;
  for (const [index, step] of flow.steps.entries()) {
    if (step.kind === "form" ? done(step.id) : step.kind !== "question") continue;
    const picked = answers[step.id];
    if (step.kind === "question" && picked && answerProblem(step, picked) === undefined) {
      kept[step.id] = picked;
    } else earliest = Math.min(earliest, index);
  }
  return { kept, position: earliest };
}

function positionFor(
  flow: OnboardingFlow,
  position: number,
  state: AccountState,
  reached: boolean,
) {
  const account = accountPosition(flow);
  const confirm = confirmPosition(flow);
  if (state === "unconfirmed" && reached && confirm !== undefined) return confirm;
  if (state !== "ready") return Math.min(position, account);
  const signedIn = reached ? Math.max(position, account) : position;
  return signedIn === confirm ? flow.steps.length - 1 : signedIn;
}

export function resume(
  flow: OnboardingFlow,
  stored: unknown,
  {
    account: state,
    now,
    leftOut = [],
    stepDone = () => true,
  }: {
    account: AccountState;
    now: number;
    leftOut?: LeftOut;
    stepDone?: (step: string, answers: Answers) => boolean;
  },
): Journey {
  const parsed = savedJourneySchema.safeParse(stored);
  if (!parsed.success) return begin();
  const { step, answers, method } = parsed.data;
  const left = flow.steps.findIndex((candidate) => candidate.id === step);
  if (left < 0) return begin();
  const { kept, position } = keptAnswers(
    flow,
    answers,
    left,
    (form) => leftOut.includes(form) || stepDone(form, answers),
  );
  const shown = shownFrom(flow, position, leftOut);
  return {
    ...begin(),
    position: positionFor(flow, shown, state, left >= accountPosition(flow)),
    answers: kept,
    enteredAt: now,
    ...(method ? { method } : {}),
  };
}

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

function finished(flow: OnboardingFlow, journey: Journey): Move {
  return {
    journey: { ...journey, finished: true },
    events: [onboardingEvent("onboarding_completed", { flow: flow.id })],
  };
}

export function finish(flow: OnboardingFlow, journey: Journey): Move {
  if (journey.finished || stepAt(flow, journey.position).kind !== "paywall") {
    return { journey, events: [] };
  }
  return finished(flow, journey);
}

export function pick(journey: Journey, question: string, picked: readonly string[]): Journey {
  return { ...journey, answers: { ...journey.answers, [question]: picked }, problem: undefined };
}

export function choose(journey: Journey, method: AccountMethod): Journey {
  return { ...journey, method };
}

function moveTo(journey: Journey, position: number, now: number): Journey {
  return { ...journey, position, enteredAt: now, problem: undefined, checked: false };
}

export function followAccount(
  flow: OnboardingFlow,
  journey: Journey,
  account: AccountState,
  now: number,
): Move {
  const step = stepAt(flow, journey.position);
  const confirm = confirmPosition(flow);
  const last = flow.steps.length - 1;
  const goTo = (position: number): Move => ({
    journey: moveTo(journey, position, now),
    events: [viewed(flow, position)],
  });
  const withAccount = () =>
    stepAt(flow, last).kind === "paywall" ? goTo(last) : finished(flow, journey);
  if (journey.finished) return { journey, events: [] };
  if (step.kind === "confirm") {
    if (account === "unconfirmed") return { journey, events: [] };
    return account === "ready" ? withAccount() : goTo(accountPosition(flow));
  }
  if (step.kind !== "account" || account === "none") return { journey, events: [] };
  if (account === "unconfirmed" && confirm === undefined) return { journey, events: [] };
  const move = account === "unconfirmed" && confirm !== undefined ? goTo(confirm) : withAccount();
  return {
    journey: move.journey,
    events: [
      onboardingEvent("onboarding_account_completed", {
        flow: flow.id,
        step: step.id,
        ...(journey.method ? { method: journey.method } : {}),
      }),
      ...move.events,
    ],
  };
}

export function next(
  flow: OnboardingFlow,
  journey: Journey,
  now: number,
  { leftOut = [], ready = true }: Moving = {},
): Move {
  const step = stepAt(flow, journey.position);
  if (step.kind === "paywall" || step.kind === "account" || step.kind === "confirm") {
    return { journey, events: [] };
  }
  const events: OnboardingEvent[] = [];
  if ((step.kind === "form" || step.kind === "demo") && !ready) {
    return { journey: { ...journey, checked: true, failures: journey.failures + 1 }, events };
  }
  let answers = journey.answers;
  if (step.kind === "question") {
    const picked = journey.answers[step.id] ?? [];
    const problem = answerProblem(step, picked);
    if (problem) {
      return { journey: { ...journey, problem, failures: journey.failures + 1 }, events };
    }
    answers = { ...answers, [step.id]: picked };
    const first = picked[0];
    const answer = step.id === foundUsQuestion.id && isFoundUs(first) ? first : undefined;
    events.push(
      onboardingEvent("onboarding_question_answered", {
        flow: flow.id,
        step: step.id,
        ...(answer === undefined ? {} : { answer }),
      }),
    );
  }
  const position = shownFrom(flow, journey.position + 1, leftOut);
  return {
    journey: { ...journey, answers, position, enteredAt: now, problem: undefined, checked: false },
    events: [...events, viewed(flow, position)],
  };
}

function previousPosition(flow: OnboardingFlow, journey: Journey, leftOut: LeftOut) {
  const kind = stepAt(flow, journey.position).kind;
  if (kind === "paywall" || kind === "confirm") return undefined;
  for (let position = journey.position - 1; position >= 0; position -= 1) {
    const step = stepAt(flow, position);
    if (step.kind !== "progress" && !leftOut.includes(step.id)) return position;
  }
  return undefined;
}

export function canGoBack(flow: OnboardingFlow, journey: Journey, leftOut: LeftOut = []) {
  return previousPosition(flow, journey, leftOut) !== undefined;
}

export function back(
  flow: OnboardingFlow,
  journey: Journey,
  now: number,
  leftOut: LeftOut = [],
): Move {
  const position = previousPosition(flow, journey, leftOut);
  if (position === undefined) return { journey, events: [] };
  return {
    journey: { ...journey, position, enteredAt: now, problem: undefined, checked: false },
    events: [viewed(flow, position)],
  };
}

export function place(flow: OnboardingFlow, position: number, leftOut: LeftOut = []) {
  const shown = (step: OnboardingStep, index: number) =>
    !leftOut.includes(step.id) && (step.kind !== "confirm" || index === position);
  return {
    position: flow.steps.slice(0, position).filter(shown).length,
    count: flow.steps.filter(shown).length,
  };
}

export function canSkip(flow: OnboardingFlow, journey: Journey) {
  return flow.skippable === true && journey.position < accountPosition(flow);
}

export function skip(flow: OnboardingFlow, journey: Journey, now: number): Move {
  const step = stepAt(flow, journey.position);
  const account = accountPosition(flow);
  if (!canSkip(flow, journey)) return { journey, events: [] };
  return {
    journey: { ...journey, position: account, enteredAt: now, problem: undefined, checked: false },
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
