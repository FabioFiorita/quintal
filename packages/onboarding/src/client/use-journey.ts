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
import type { AccountMethod } from "../contracts/flow.ts";
import type { AccountMode, looseProps } from "../contracts/screen.ts";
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
  }

  const step = stepAt(flow, journey.position);
  useWhenReady(`${step.kind}:${account}`, () => {
    const move = followAccount(flow, journey, account, Date.now());
    if (move.journey !== journey) apply(move);
  });

  function goOn() {
    const ready =
      step.kind === "form" || step.kind === "demo" ? stepDone(step.id, journey.answers) : true;
    apply(next(flow, journey, Date.now(), { leftOut, ready }));
  }

  function complete() {
    const move = finish(flow, journey);
    apply(move);
    if (move.events.length > 0) onComplete(journey.answers);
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
    bar: { position, count, label: copy.position(position + 1, count) },
    goOn,
    goBack: canGoBack(flow, journey, leftOut)
      ? () => apply(back(flow, journey, Date.now(), leftOut))
      : undefined,
    secondAction,
    pick: (picked: readonly string[]) => keep(pick(journey, step.id, picked)),
    complete,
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
