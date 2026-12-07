import {
  Choice,
  FormScreen,
  Icon,
  IconButton,
  MainAction,
  MultiChoice,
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

function FlowForOneAccount<const Of extends Flow>(props: OnboardingFlowProps<Of>) {
  const { flow, copy, slots, onEvent, onComplete, onSave, accountReady, onSignIn } =
    looseProps(props);
  const [start] = useState(() => ({
    resumed: props.saved != null,
    journey: resume(flow, props.saved, { accountReady, now: Date.now() }),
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
  const steps = flow.steps.length - 1;
  const welcome = step.kind === "promise";
  const continueButton = (
    <MainAction
      label={welcome ? copy.start : (words.action ?? copy.continue)}
      onPress={() => apply(next(flow, journey, Date.now()))}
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
        return Demo ? <Demo /> : null;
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
      case "question": {
        const options = optionsFor(words, step);
        const picked = journey.answers[step.id] ?? [];
        const choosePicked = (values: readonly string[]) => keep(pick(journey, step.id, values));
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
    <FormScreen
      failedSaves={journey.failures}
      pinsMainAction
      header={
        welcome ? undefined : (
          <View className="-ml-2 h-11 flex-row items-center gap-3">
            <View className="size-11 items-center justify-center">
              {canGoBack(flow, journey) ? (
                <IconButton
                  icon="back"
                  label={copy.back}
                  onPress={() => apply(back(flow, journey, Date.now()))}
                />
              ) : null}
            </View>
            <StepBar
              position={journey.position}
              count={steps}
              label={copy.position(journey.position + 1, steps)}
            />
          </View>
        )
      }
    >
      <View className="gap-2">
        <Text variant="title">{words.title}</Text>
        {words.lead ? <Text variant="quiet">{words.lead}</Text> : null}
      </View>
      {body()}
      {journey.problem && step.kind === "question" ? (
        <Text variant="error">{copy.problem(journey.problem, answerLimits(step))}</Text>
      ) : null}
      {action()}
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
    </FormScreen>
  );
}
