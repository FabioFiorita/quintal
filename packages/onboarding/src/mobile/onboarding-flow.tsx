import {
  ActionScreen,
  ChoiceCards,
  FloatingHeader,
  Icon,
  IconButton,
  MainAction,
  Rise,
  SecondaryAction,
  StepBar,
  StepRow,
  Text,
} from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { answerLimits, type OnboardingFlow as Flow } from "../contracts/index.ts";
import { useSignOuts } from "../client/sign-outs.ts";
import { StepSlot } from "../client/step-slot.tsx";
import { useJourney, useProgressTicks } from "../client/use-journey.ts";
import {
  headingFor,
  looseProps,
  optionsFor,
  wordsFor,
  type OnboardingFlowProps,
} from "../contracts/screen.ts";

export function OnboardingFlow<const Of extends Flow>(props: MobileFlowProps<Of>) {
  return <FlowForOneAccount key={useSignOuts(props.accountReady)} {...props} />;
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
  const { ticks, done } = useProgressTicks(lines.length, from, milliseconds);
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
      {done ? ready : null}
    </>
  );
}

type MobileFlowProps<Of extends Flow> = OnboardingFlowProps<Of> & {
  settings?: ReactNode;
};

function Part({ moves, order, children }: { moves: boolean; order: number; children: ReactNode }) {
  return moves ? <Rise order={order}>{children}</Rise> : children;
}

function Choices({
  step,
  words,
  picked,
  OptionMark,
  onChange,
}: {
  step: Extract<ReturnType<typeof useJourney>["step"], { kind: "question" }>;
  words: ReturnType<typeof wordsFor>;
  picked: readonly string[];
  OptionMark: ReturnType<typeof looseProps>["slots"]["OptionMark"];
  onChange: (picked: readonly string[]) => void;
}) {
  return (
    <ChoiceCards
      label={words.title}
      options={optionsFor(words, step)}
      picked={picked}
      many={step.choice === "many"}
      mark={
        OptionMark
          ? (option, chosen) => <OptionMark step={step.id} option={option} picked={chosen} />
          : undefined
      }
      onChange={onChange}
    />
  );
}

function FlowForOneAccount<const Of extends Flow>(props: MobileFlowProps<Of>) {
  const loose = looseProps(props);
  const { slots, account } = loose;
  const run = useJourney(loose, () => Keyboard.dismiss());
  const { copy, journey, step, goBack, secondAction } = run;
  const settings = account === "ready" ? props.settings : undefined;
  const stepBar = <StepBar {...run.bar} />;

  if (step.kind === "confirm") {
    const { Confirm } = slots;
    return Confirm ? <Confirm progress={stepBar} /> : null;
  }

  if (step.kind === "paywall") {
    const { Paywall } = slots;
    return (
      <View className="flex-1">
        <FloatingHeader>
          <StepRow overArt left={settings}>
            {stepBar}
          </StepRow>
        </FloatingHeader>
        <Paywall answers={journey.answers} complete={run.complete} />
      </View>
    );
  }

  const words = wordsFor(copy, step.id, journey.answers);
  const heading = headingFor(words, run.account.mode);
  const welcome = step.kind === "promise";
  const moves = slots.scenes !== undefined;
  const Scene = slots.scenes?.[step.id];
  const continueButton = (
    <MainAction label={welcome ? copy.start : (words.action ?? copy.continue)} onPress={run.goOn} />
  );

  return (
    <ActionScreen
      scrollKey={journey.position}
      failedSaves={journey.failures}
      header={
        welcome ? undefined : (
          <StepRow
            left={goBack ? <IconButton icon="back" label={copy.back} onPress={goBack} /> : settings}
          >
            {stepBar}
          </StepRow>
        )
      }
    >
      <View key={journey.position} className="gap-5">
        {Scene ? (
          <Part moves={moves} order={0}>
            <Scene answers={journey.answers} />
          </Part>
        ) : null}
        <Part moves={moves} order={1}>
          <View className="gap-2">
            <Text variant="title">{heading.title}</Text>
            {heading.lead ? <Text variant="quiet">{heading.lead}</Text> : null}
          </View>
        </Part>
        <Part moves={moves} order={2}>
          {step.kind === "question" ? (
            <Choices
              step={step}
              words={words}
              picked={journey.answers[step.id] ?? []}
              OptionMark={slots.OptionMark}
              onChange={run.pick}
            />
          ) : (
            <StepSlot slots={slots} run={run} />
          )}
        </Part>
      </View>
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
      ) : step.kind === "account" ? null : (
        continueButton
      )}
      {secondAction ? (
        <SecondaryAction label={secondAction.label} onPress={secondAction.go} />
      ) : null}
    </ActionScreen>
  );
}
