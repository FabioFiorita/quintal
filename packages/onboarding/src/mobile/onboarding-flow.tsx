import {
  ActionScreen,
  ChoiceCards,
  FloatingHeader,
  Icon,
  IconButton,
  MainAction,
  Rise,
  SecondaryAction,
  StepRow,
  Text,
  useRenderAgainAt,
  useReportOnce,
} from "@quintal/ui/mobile";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { answerLimits, type OnboardingFlow as Flow } from "../contracts/index.ts";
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
import { useSignOuts } from "../client/saved-journey.ts";
import {
  headingFor,
  looseProps,
  optionsFor,
  wordsFor,
  type AccountMode,
  type OnboardingFlowProps,
} from "../contracts/screen.ts";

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
          <View key={line} className="flex-row items-start gap-3">
            <View className="mt-0.5">
              <Icon name="check" tone="quiet" />
            </View>
            <View className="flex-1">
              <Text>{line}</Text>
            </View>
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

type MobileFlowProps<Of extends Flow> = OnboardingFlowProps<Of> & {
  settings?: ReactNode;
};

export function OnboardingFlow<const Of extends Flow>(props: MobileFlowProps<Of>) {
  return <FlowForOneAccount key={useSignOuts(props.accountReady)} {...props} />;
}

function Part({ moves, order, children }: { moves: boolean; order: number; children: ReactNode }) {
  return moves ? <Rise order={order}>{children}</Rise> : children;
}

function FlowForOneAccount<const Of extends Flow>(props: MobileFlowProps<Of>) {
  const { flow, copy, slots, onEvent, onComplete, onSave, account, onSignIn } = looseProps(props);
  const leftOut = slots.leftOut ?? [];
  const stepDone = slots.stepDone ?? (() => true);
  const [start] = useState(() => ({
    resumed: props.saved != null,
    journey: resume(flow, props.saved, { account, now: Date.now(), leftOut, stepDone }),
  }));
  const [journey, setJourney] = useState<Journey>(start.journey);
  const [accountMode, setAccountMode] = useState<AccountMode>("signUp");
  useReportOnce(flow.id, () => {
    for (const event of opened(flow, start.journey, start.resumed)) onEvent(event);
  });

  function keep(next: Journey) {
    setJourney(next);
    onSave(saved(flow, next));
  }

  function apply(move: Move) {
    if (move.journey.position !== journey.position) Keyboard.dismiss();
    keep(move.journey);
    for (const event of move.events) onEvent(event);
  }

  const step = stepAt(flow, journey.position);
  const settings = account === "ready" ? props.settings : undefined;
  useReportOnce(`${step.kind}:${account}`, () => {
    const move = followAccount(flow, journey, account, Date.now());
    if (move.journey !== journey) apply(move);
  });

  const bar = place(flow, journey.position, leftOut);
  const stepBar = (
    <StepBar
      position={bar.position}
      count={bar.count}
      label={copy.position(bar.position + 1, bar.count)}
    />
  );

  if (step.kind === "confirm") {
    const { Confirm } = slots;
    return Confirm ? <Confirm progress={stepBar} /> : null;
  }

  if (step.kind === "paywall") {
    const { Paywall } = slots;
    return (
      <View className="flex-1">
        <FloatingHeader>
          <StepRow left={settings}>{stepBar}</StepRow>
        </FloatingHeader>
        <Paywall
          answers={journey.answers}
          complete={() => {
            const move = finish(flow, journey);
            apply(move);
            if (move.events.length > 0) onComplete(journey.answers);
          }}
        />
      </View>
    );
  }

  const words = wordsFor(copy, step.id, journey.answers);
  const heading = headingFor(words, accountMode);
  const welcome = step.kind === "promise";
  const moves = slots.scene !== undefined;
  const picture = slots.scene?.({ step: step.id, answers: journey.answers });
  const continueButton = (
    <MainAction
      label={welcome ? copy.start : (words.action ?? copy.continue)}
      onPress={() => {
        const ready =
          step.kind === "form" || step.kind === "demo" ? stepDone(step.id, journey.answers) : true;
        apply(next(flow, journey, Date.now(), { leftOut, ready }));
      }}
    />
  );

  function body() {
    switch (step.kind) {
      case "demo": {
        const { Demo } = slots;
        return Demo ? <Demo checked={journey.checked} answers={journey.answers} /> : null;
      }
      case "tip": {
        const { Tip } = slots;
        return Tip ? <Tip step={step.id} answers={journey.answers} /> : null;
      }
      case "reveal": {
        const { Reveal } = slots;
        return Reveal ? <Reveal answers={journey.answers} /> : null;
      }
      case "account": {
        const { Account } = slots;
        return (
          <Account
            answers={journey.answers}
            choose={(method) => keep(choose(journey, method))}
            mode={accountMode}
            onModeChange={setAccountMode}
          />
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
        return (
          <ChoiceCards
            label={words.title}
            options={options}
            picked={picked}
            many={step.choice === "many"}
            mark={
              OptionMark
                ? (option, chosen) => <OptionMark step={step.id} option={option} picked={chosen} />
                : undefined
            }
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
      scrollKey={journey.position}
      failedSaves={journey.failures}
      header={
        welcome ? undefined : (
          <StepRow
            left={
              canGoBack(flow, journey, leftOut) ? (
                <IconButton
                  icon="back"
                  label={copy.back}
                  onPress={() => apply(back(flow, journey, Date.now(), leftOut))}
                />
              ) : (
                settings
              )
            }
          >
            {stepBar}
          </StepRow>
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
            <Text variant="title">{heading.title}</Text>
            {heading.lead ? <Text variant="quiet">{heading.lead}</Text> : null}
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
      {welcome ? (
        <SecondaryAction label={copy.signIn} onPress={onSignIn} />
      ) : copy.skip && canSkip(flow, journey) ? (
        <SecondaryAction label={copy.skip} onPress={() => apply(skip(flow, journey, Date.now()))} />
      ) : null}
    </ActionScreen>
  );
}
