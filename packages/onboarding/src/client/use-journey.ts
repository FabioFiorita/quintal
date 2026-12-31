import { useRenderAgainAt } from "@quintal/ui/hooks/use-render-again-at";
import { useWhenReady } from "@quintal/ui/hooks/use-when-ready";
import { useState, useSyncExternalStore } from "react";
import {
  back,
  canGoBack,
  canSkip,
  choose,
  finish,
  followAccount,
  next,
  opened,
  pick,
  place,
  progressSchedule,
  resume,
  saved,
  skip,
  stepAt,
  type Journey,
  type Move,
} from "../contracts/journey.ts";
import { answerLimits, type AccountMethod } from "../contracts/flow.ts";
import { wordsFor, type AccountMode, type looseProps } from "../contracts/screen.ts";
import { useCopy } from "./copy.ts";

export function useJourney(props: ReturnType<typeof looseProps>, onStepChange: () => void) {
  const { flow, slots, account, onEvent, onSave, onComplete, onSignIn } = props;
  const copy = useCopy(props.copy);
  const leftOut = slots.leftOut ?? [];
  const stepDone = slots.stepDone ?? (() => true);
  const [start] = useState(() => ({
    resumed: props.saved != null,
    journey: resume(flow, props.saved, { account, now: Date.now(), leftOut, stepDone }),
  }));
  const [journey, setJourney] = useState<Journey>(start.journey);
  const [mode, onModeChange] = useState<AccountMode>("signUp");
  useWhenReady(flow.id, () => {
    for (const event of opened(flow, start.journey, start.resumed)) onEvent(event);
  });

  function keep(changed: Journey) {
    setJourney(changed);
    onSave(saved(flow, changed));
  }

  function apply(move: Move) {
    if (move.journey.position !== journey.position) onStepChange();
    keep(move.journey);
    for (const event of move.events) onEvent(event);
    if (move.journey.finished && !journey.finished) onComplete(move.journey.answers);
  }

  const step = stepAt(flow, journey.position);
  useWhenReady(`${step.kind}:${account}`, () => {
    const move = followAccount(flow, journey, account, Date.now());
    if (move.journey !== journey) apply(move);
  });

  const held = step.kind === "form" || step.kind === "demo";
  const ready = !held || stepDone(step.id, journey.answers);
  const goOn = () => apply(next(flow, journey, Date.now(), { leftOut, ready }));

  function problem() {
    if (step.kind === "question" && journey.problem)
      return copy.problem(journey.problem, answerLimits(step));
    return step.kind === "demo" && journey.checked && !ready
      ? wordsFor(copy, step.id, journey.answers).nudge
      : undefined;
  }

  const skipping =
    copy.skip && canSkip(flow, journey)
      ? { label: copy.skip, go: () => apply(skip(flow, journey, Date.now())) }
      : undefined;
  const secondAction = step.kind === "promise" ? { label: copy.signIn, go: onSignIn } : skipping;

  const { position, count } = place(flow, journey.position, leftOut);
  return {
    copy,
    journey,
    startingAnswers: start.journey.answers,
    step,
    problem: problem(),
    bar: { position, count, label: copy.position(position + 1, count) },
    goOn,
    goBack: canGoBack(flow, journey, leftOut)
      ? () => apply(back(flow, journey, Date.now(), leftOut))
      : undefined,
    secondAction,
    pick: (picked: readonly string[]) => keep(pick(journey, step.id, picked)),
    complete: () => apply(finish(flow, journey)),
    account: {
      mode,
      onModeChange,
      choose: (method: AccountMethod) => keep(choose(journey, method)),
    },
  };
}

const subscribeNever = () => () => {};

export function useProgressTicks(lines: number, from: number, milliseconds: number) {
  const schedule = progressSchedule(milliseconds, lines, from);
  const ticks = useSyncExternalStore(subscribeNever, () => schedule.ticksAt(Date.now()));
  useRenderAgainAt(schedule.nextAt(ticks));
  return { ticks, done: ticks === schedule.count };
}
