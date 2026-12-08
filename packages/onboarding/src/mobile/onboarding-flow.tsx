import {
  ActionScreen,
  Choice,
  Icon,
  IconButton,
  MainAction,
  MultiChoice,
  Rise,
  Text,
  TextLink,
  useRenderAgainAt,
  useReportOnce,
} from "@quintal/ui/mobile";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { View } from "react-native";
import { answerLimits, type OnboardingFlow as Flow } from "../contracts/index.ts";
import {
  back,
  canGoBack,
  choose,
  finish,
  next,
  opened,
  pick,
  place,
  progressSchedule,
  resume,
  saved,
  finishAccount,
  skip,
  stepAt,
  type Journey,
  type Move,
} from "../contracts/journey.ts";
import { useSignOuts } from "../client/saved-journey.ts";
import { looseProps, optionsFor, wordsFor, type OnboardingFlowProps } from "../contracts/screen.ts";
import { OptionCards } from "./option-cards.tsx";

const subscribeNever = () => () => {};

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
  const schedule = progressSchedule(milliseconds, lines.length, from);
  const ticks = useSyncExternalStore(subscribeNever, () => schedule.ticksAt(Date.now()));
  useRenderAgainAt(schedule.nextAt(ticks));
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
      {ticks === schedule.count ? ready : null}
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
  return <FlowForOneAccount key={useSignOuts(props.accountReady)} {...props} />;
}

function Part({ moves, order, children }: { moves: boolean; order: number; children: ReactNode }) {
  return moves ? <Rise order={order}>{children}</Rise> : children;
}

function FlowForOneAccount<const Of extends Flow>(props: OnboardingFlowProps<Of>) {
  const { flow, copy, slots, onEvent, onComplete, onSave, accountReady, onSignIn } =
    looseProps(props);
  const leftOut = slots.leftOut ?? [];
  const stepDone = slots.stepDone ?? (() => true);
  const [start] = useState(() => ({
    resumed: props.saved != null,
    journey: resume(flow, props.saved, { accountReady, now: Date.now(), leftOut, stepDone }),
  }));
  const [journey, setJourney] = useState<Journey>(start.journey);
  useReportOnce(flow.id, () => {
    for (const event of opened(flow, start.journey, start.resumed)) onEvent(event);
  });

  function keep(next: Journey) {
    setJourney(next);
    onSave(saved(flow, next));
  }

  function apply(move: Move) {
    keep(move.journey);
    for (const event of move.events) onEvent(event);
  }

  const step = stepAt(flow, journey.position);
  useReportOnce(step.kind === "account" && accountReady, (ready) => {
    if (ready) apply(finishAccount(flow, journey, Date.now()));
  });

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

  const words = wordsFor(copy, step.id, journey.answers);
  const bar = place(flow, journey.position, leftOut);
  const welcome = step.kind === "promise";
  const moves = slots.scene !== undefined;
  const picture = slots.scene?.({ step: step.id, answers: journey.answers });
  const moveOn = (ready: boolean) => apply(next(flow, journey, Date.now(), { leftOut, ready }));
  const continueButton = (
    <MainAction
      label={welcome ? copy.start : (words.action ?? copy.continue)}
      onPress={() =>
        moveOn(step.kind === "form" || step.kind === "demo" ? stepDone(step.id) : true)
      }
    />
  );

  function body() {
    switch (step.kind) {
      case "promise": {
        const { Promise: PromiseVisual } = slots;
        return PromiseVisual ? <PromiseVisual /> : null;
      }
      case "demo": {
        const { Demo } = slots;
        return Demo ? <Demo checked={journey.checked} /> : null;
      }
      case "tip": {
        const { Tip } = slots;
        return Tip ? <Tip step={step.id} answers={journey.answers} /> : null;
      }
      case "progress": {
        const { Progress } = slots;
        return Progress ? <Progress answers={journey.answers} /> : null;
      }
      case "reveal": {
        const { Reveal } = slots;
        return Reveal ? <Reveal answers={journey.answers} /> : null;
      }
      case "account": {
        const { Account } = slots;
        return (
          <Account answers={journey.answers} choose={(method) => keep(choose(journey, method))} />
        );
      }
      case "form": {
        const { Form } = slots;
        return Form ? (
          <Form step={step.id} answers={journey.answers} checked={journey.checked} />
        ) : null;
      }
      case "question": {
        const options = optionsFor(words, step);
        const picked = journey.answers[step.id] ?? [];
        const choosePicked = (values: readonly string[]) => keep(pick(journey, step.id, values));
        const { OptionMark } = slots;
        if (OptionMark || options.some((option) => "reply" in option)) {
          return (
            <OptionCards
              label={words.title}
              options={options}
              picked={picked}
              many={step.choice === "many"}
              mark={
                OptionMark
                  ? (option, chosen) => (
                      <OptionMark step={step.id} option={option} picked={chosen} />
                    )
                  : undefined
              }
              onChange={choosePicked}
            />
          );
        }
        return step.choice === "one" ? (
          <Choice
            label={words.title}
            options={options}
            value={picked[0] ?? ""}
            onChange={(value) => choosePicked([value])}
          />
        ) : (
          <MultiChoice
            label={words.title}
            options={options}
            value={picked}
            onChange={choosePicked}
          />
        );
      }
      default:
        return null;
    }
  }

  function action() {
    if (step.kind === "account") return null;
    if (step.kind === "progress") {
      return (
        <ProgressLines
          key={journey.enteredAt}
          lines={words.lines ?? []}
          from={journey.enteredAt}
          milliseconds={step.milliseconds}
          ready={continueButton}
        />
      );
    }
    return continueButton;
  }

  return (
    <ActionScreen
      failedSaves={journey.failures}
      header={
        welcome ? undefined : (
          <View className="-ml-2 h-11 flex-row items-center gap-3">
            <View className="size-11 items-center justify-center">
              {canGoBack(flow, journey, leftOut) ? (
                <IconButton
                  icon="back"
                  label={copy.back}
                  onPress={() => apply(back(flow, journey, Date.now(), leftOut))}
                />
              ) : null}
            </View>
            <StepBar
              position={bar.position}
              count={bar.count}
              label={copy.position(bar.position + 1, bar.count)}
            />
          </View>
        )
      }
    >
      <View key={journey.position} className="gap-5">
        {picture ? (
          <Part moves={moves} order={0}>
            {picture}
          </Part>
        ) : null}
        <Part moves={moves} order={1}>
          <View className="gap-2">
            <Text variant="title">{words.title}</Text>
            {words.lead ? <Text variant="quiet">{words.lead}</Text> : null}
          </View>
        </Part>
        <Part moves={moves} order={2}>
          {body()}
        </Part>
      </View>
      {journey.problem && step.kind === "question" ? (
        <Text variant="error">{copy.problem(journey.problem, answerLimits(step))}</Text>
      ) : null}
      {action()}
      {step.kind === "form" && step.optional && words.skip ? (
        <TextLink
          label={words.skip}
          onPress={() => {
            slots.clearForm?.(step.id);
            moveOn(true);
          }}
        />
      ) : null}
      {welcome ? (
        <View className="flex-row flex-wrap items-center justify-center gap-x-1">
          <Text variant="quiet">{copy.signIn.prompt}</Text>
          <TextLink
            inline
            label={copy.signIn.link}
            accessibilityLabel={`${copy.signIn.prompt} ${copy.signIn.link}`}
            onPress={onSignIn}
          />
        </View>
      ) : null}
      {flow.skippable && copy.skip && journey.position < flow.steps.length - 2 ? (
        <TextLink label={copy.skip} onPress={() => apply(skip(flow, journey, Date.now()))} />
      ) : null}
    </ActionScreen>
  );
}
