import { Button } from "@quintal/ui/shadcn/button";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@quintal/ui/shadcn/field";
import { RadioGroup, RadioGroupItem } from "@quintal/ui/shadcn/radio-group";
import { IconButton, useRenderAgainAt, useReportOnce } from "@quintal/ui/web";
import { CheckIcon, ChevronLeftIcon } from "lucide-react";
import { useId, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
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
  actions,
}: {
  lines: readonly string[];
  from: number;
  milliseconds: number;
  actions: (ready: boolean) => ReactNode;
}) {
  const schedule = progressSchedule(milliseconds, lines.length, from);
  const ticks = useSyncExternalStore(subscribeNever, () => schedule.ticksAt(Date.now()));
  useRenderAgainAt(schedule.nextAt(ticks));
  return (
    <>
      <ul className="grid flex-1 content-start gap-3 sm:text-lg" aria-live="polite">
        {lines.slice(0, ticks).map((line) => (
          <li key={line} className="flex items-center gap-3">
            <CheckIcon aria-hidden className="size-4 text-muted-foreground" />
            {line}
          </li>
        ))}
      </ul>
      {actions(ticks === schedule.count)}
    </>
  );
}

function StepBar({ position, count, label }: { position: number; count: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={position + 1}
      aria-valuetext={label}
      className="flex h-1.5 gap-1"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`flex-1 rounded-full transition-colors ${index <= position ? "bg-primary" : "bg-primary/20"}`}
        />
      ))}
    </div>
  );
}

function ChoiceCard({ id, label, control }: { id: string; label: string; control: ReactNode }) {
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle className="text-base font-normal">{label}</FieldTitle>
        </FieldContent>
        {control}
      </Field>
    </FieldLabel>
  );
}

function OneChoice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(chosen) => {
        if (typeof chosen === "string") onChange(chosen);
      }}
    >
      {options.map((option) => (
        <ChoiceCard
          key={option.value}
          id={`${id}-${option.value}`}
          label={option.label}
          control={<RadioGroupItem value={option.value} id={`${id}-${option.value}`} />}
        />
      ))}
    </RadioGroup>
  );
}

function ManyChoices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  value: readonly string[];
  onChange: (value: readonly string[]) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="grid gap-3">
      {options.map((option) => (
        <ChoiceCard
          key={option.value}
          id={`${id}-${option.value}`}
          label={option.label}
          control={
            <Checkbox
              id={`${id}-${option.value}`}
              checked={value.includes(option.value)}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...value, option.value]
                    : value.filter((picked) => picked !== option.value),
                )
              }
            />
          }
        />
      ))}
    </div>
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
  function actions(ready: boolean) {
    return (
      <div className="flex min-h-10 items-center gap-3">
        {canGoBack(flow, journey) ? (
          <IconButton
            label={copy.back}
            size="icon-lg"
            onClick={() => apply(back(flow, journey, Date.now()))}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </IconButton>
        ) : null}
        {ready ? (
          <Button type="submit" size="lg" className="flex-1 sm:ml-auto sm:min-w-36 sm:flex-none">
            {copy.continue}
          </Button>
        ) : null}
      </div>
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply(next(flow, journey, Date.now()));
  }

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
          <OneChoice
            label={words.title}
            options={options}
            value={picked[0] ?? ""}
            onChange={(value) => choose([value])}
          />
        ) : (
          <ManyChoices label={words.title} options={options} value={picked} onChange={choose} />
        );
      }
      default:
        return null;
    }
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={words.title}
      className="flex w-full max-w-xl flex-col gap-8 justify-self-center sm:min-h-[min(38rem,calc(100dvh-14rem))] sm:rounded-2xl sm:bg-card sm:p-10 sm:text-card-foreground sm:ring-1 sm:ring-foreground/10"
    >
      <StepBar
        position={journey.position}
        count={steps}
        label={copy.position(journey.position + 1, steps)}
      />
      <div
        key={journey.position}
        className="flex flex-1 flex-col gap-8 transition-[opacity,translate] duration-200 ease-out starting:translate-x-2 starting:opacity-0"
      >
        <header className="grid gap-3">
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {words.title}
          </h1>
          {words.lead ? (
            <p className="text-pretty text-muted-foreground sm:text-lg">{words.lead}</p>
          ) : null}
        </header>
        {step.kind === "progress" ? (
          <ProgressLines
            key={journey.enteredAt}
            lines={words.lines ?? []}
            from={journey.enteredAt}
            milliseconds={step.milliseconds}
            actions={actions}
          />
        ) : (
          <>
            <div className="grid flex-1 content-start gap-6">
              {body()}
              {journey.problem && step.kind === "question" ? (
                <p role="alert" className="text-sm text-destructive">
                  {copy.problem(journey.problem, answerLimits(step))}
                </p>
              ) : null}
            </div>
            {actions(true)}
          </>
        )}
      </div>
      {flow.skippable && copy.skip ? (
        <Button
          type="button"
          variant="link"
          className="self-start px-0"
          onClick={() => apply(skip(flow, journey, Date.now()))}
        >
          {copy.skip}
        </Button>
      ) : null}
    </form>
  );
}
