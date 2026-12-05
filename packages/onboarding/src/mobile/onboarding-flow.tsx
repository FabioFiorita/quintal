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
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { View } from "react-native";
import { answerLimits, type OnboardingFlow as Flow } from "../contracts/index.ts";
import {
  back,
  begin,
  canGoBack,
  finish,
  next,
  pick,
  progressSchedule,
  skip,
  opened,
  stepAt,
  type Journey,
  type Move,
} from "../contracts/journey.ts";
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
  const { flow, copy, slots, onEvent, onComplete } = looseProps(props);
  const [journey, setJourney] = useState<Journey>(begin);
  useReportOnce(flow.id, () => {
    for (const event of opened(flow)) onEvent(event);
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
      case "promise": {
        const { Promise: PromiseVisual } = slots;
        return PromiseVisual ? <PromiseVisual /> : null;
      }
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
            onPress={() => apply(back(flow, journey, Date.now()))}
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
