import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@quintal/ui/shadcn/field";
import { RadioGroup, RadioGroupItem } from "@quintal/ui/shadcn/radio-group";
import {
  BackButton,
  Button,
  StepHeading,
  StepRow,
  useRenderAgainAt,
  useWhenReady,
} from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { CheckIcon } from "lucide-react";
import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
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
  type PaywallProps as SharedPaywallProps,
} from "../contracts/screen.ts";

const subscribeNever = () => () => {};

function useProgressTicks(lines: number, from: number, milliseconds: number) {
  const schedule = progressSchedule(milliseconds, lines, from);
  const ticks = useSyncExternalStore(subscribeNever, () => schedule.ticksAt(Date.now()));
  useRenderAgainAt(schedule.nextAt(ticks));
  return { ticks, done: ticks === schedule.count };
}

function ProgressLines({
  lines,
  from,
  milliseconds,
}: {
  lines: readonly string[];
  from: number;
  milliseconds: number;
}) {
  const { ticks } = useProgressTicks(lines.length, from, milliseconds);
  return (
    <ul className="grid flex-1 content-start gap-3 sm:text-lg" aria-live="polite">
      {lines.slice(0, ticks).map((line) => (
        <li key={line} className="flex items-start gap-3">
          <CheckIcon aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground sm:mt-1.5" />
          {line}
        </li>
      ))}
    </ul>
  );
}

function WhenProgressDone({
  lines,
  from,
  milliseconds,
  children,
}: {
  lines: number;
  from: number;
  milliseconds: number;
  children: ReactNode;
}) {
  return useProgressTicks(lines, from, milliseconds).done ? children : null;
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

interface Option {
  value: string;
  label: string;
  reply?: string;
}

type Mark = (option: string, picked: boolean) => ReactNode;

function ChoiceCard({
  id,
  label,
  reply,
  mark,
  control,
}: {
  id: string;
  label: string;
  reply?: string;
  mark?: ReactNode;
  control: ReactNode;
}) {
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal" className="has-[>[data-slot=field-content]]:items-center">
        {mark}
        <FieldContent>
          <FieldTitle className="text-base font-normal">{label}</FieldTitle>
        </FieldContent>
        {control}
      </Field>
      {reply ? (
        <p className="-mt-3 self-stretch px-4 pb-4 text-left text-sm font-medium">{reply}</p>
      ) : null}
    </FieldLabel>
  );
}

function OneChoice({
  label,
  options,
  value,
  mark,
  onChange,
}: {
  label: string;
  options: readonly Option[];
  value: string;
  mark?: Mark | undefined;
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
          reply={option.value === value ? option.reply : undefined}
          mark={mark?.(option.value, option.value === value)}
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
  mark,
  onChange,
}: {
  label: string;
  options: readonly Option[];
  value: readonly string[];
  mark?: Mark | undefined;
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
          reply={value.includes(option.value) ? option.reply : undefined}
          mark={mark?.(option.value, value.includes(option.value))}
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

const frame =
  "flex w-full max-w-xl flex-col gap-8 justify-self-center sm:min-h-[min(38rem,calc(100dvh-14rem))] sm:rounded-2xl sm:bg-card sm:p-10 sm:text-card-foreground sm:ring-1 sm:ring-foreground/10";

export interface PaywallProps<Of extends Flow> extends SharedPaywallProps<Of> {
  progress: ReactNode;
}

type WebFlowProps<Of extends Flow> = OnboardingFlowProps<Of, PaywallProps<Of>>;

export function OnboardingFlow<const Of extends Flow>(props: WebFlowProps<Of>) {
  return <FlowForOneAccount key={useSignOuts(props.accountReady)} {...props} />;
}

function FlowForOneAccount<const Of extends Flow>(props: WebFlowProps<Of>) {
  const { flow, copy, slots, onEvent, onComplete, onSave, account, onSignIn } = looseProps(props);
  const leftOut = slots.leftOut ?? [];
  const stepDone = slots.stepDone ?? (() => true);
  const [start] = useState(() => ({
    resumed: props.saved != null,
    journey: resume(flow, props.saved, { account, now: Date.now(), leftOut, stepDone }),
  }));
  const [journey, setJourney] = useState<Journey>(start.journey);
  const [accountMode, setAccountMode] = useState<AccountMode>("signUp");
  useWhenReady(flow.id, () => {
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
  useWhenReady(`${step.kind}:${account}`, () => {
    const move = followAccount(flow, journey, account, Date.now());
    if (move.journey !== journey) apply(move);
  });
  const form = useForm({
    defaultValues: { answers: start.journey.answers },
    onSubmit: () => {
      const ready =
        step.kind === "form" || step.kind === "demo" ? stepDone(step.id, journey.answers) : true;
      apply(next(flow, journey, Date.now(), { leftOut, ready }));
    },
  });
  const shown = place(flow, journey.position, leftOut);
  const stepBar = (
    <StepBar
      position={shown.position}
      count={shown.count}
      label={copy.position(shown.position + 1, shown.count)}
    />
  );

  if (step.kind === "confirm") {
    const { Confirm } = slots;
    return Confirm ? (
      <div className={frame}>
        <Confirm progress={stepBar} />
      </div>
    ) : null;
  }

  if (step.kind === "paywall") {
    const { Paywall } = slots;
    return (
      <Paywall
        answers={journey.answers}
        progress={stepBar}
        complete={() => {
          const move = finish(flow, journey);
          apply(move);
          if (move.events.length > 0) onComplete(journey.answers);
        }}
      />
    );
  }

  const words = wordsFor(copy, step.id, journey.answers);
  const heading = headingFor(words, accountMode);
  const welcome = step.kind === "promise";
  const goBack = canGoBack(flow, journey, leftOut) ? (
    <BackButton label={copy.back} onClick={() => apply(back(flow, journey, Date.now(), leftOut))} />
  ) : null;

  const continueButton = (
    <Button type="submit" size="lg" className="sm:min-w-36">
      {welcome ? copy.start : (words.action ?? copy.continue)}
    </Button>
  );
  const secondButton = welcome ? (
    <Button type="button" variant="outline" size="lg" onClick={onSignIn}>
      {copy.signIn}
    </Button>
  ) : copy.skip && canSkip(flow, journey) ? (
    <Button
      type="button"
      variant="outline"
      size="lg"
      onClick={() => apply(skip(flow, journey, Date.now()))}
    >
      {copy.skip}
    </Button>
  ) : null;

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
      case "form": {
        const { Form } = slots;
        return Form ? (
          <Form step={step.id} answers={journey.answers} checked={journey.checked} />
        ) : null;
      }
      case "question": {
        const options = optionsFor(words, step);
        const { OptionMark } = slots;
        const mark: Mark | undefined = OptionMark
          ? (option, chosen) => <OptionMark step={step.id} option={option} picked={chosen} />
          : undefined;
        return (
          <form.Field name={`answers.${step.id}`}>
            {(field) => {
              const picked = field.state.value ?? [];
              const change = (values: readonly string[]) => {
                field.handleChange(values);
                keep(pick(journey, step.id, values));
              };
              return step.choice === "one" ? (
                <OneChoice
                  label={words.title}
                  options={options}
                  value={picked[0] ?? ""}
                  mark={mark}
                  onChange={(value) => change([value])}
                />
              ) : (
                <ManyChoices
                  label={words.title}
                  options={options}
                  value={picked}
                  mark={mark}
                  onChange={change}
                />
              );
            }}
          </form.Field>
        );
      }
      default:
        return null;
    }
  }

  const bar = welcome ? null : <StepRow back={goBack}>{stepBar}</StepRow>;
  const header = (
    <header className="grid gap-5">
      {slots.scene?.({ step: step.id, answers: journey.answers }) ?? null}
      <StepHeading title={heading.title} lead={heading.lead} />
    </header>
  );
  const stage =
    "flex flex-1 flex-col gap-8 transition-[opacity,translate] duration-200 ease-out starting:translate-x-2 starting:opacity-0";

  if (step.kind === "account") {
    const { Account } = slots;
    return (
      <section aria-label={heading.title} className={frame}>
        {bar}
        <div key={journey.position} className={stage}>
          {header}
          <div className="grid flex-1 content-start gap-6">
            <Account
              answers={journey.answers}
              choose={(method) => keep(choose(journey, method))}
              mode={accountMode}
              onModeChange={setAccountMode}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      aria-label={words.title}
      className={`${frame} max-sm:min-h-[calc(100dvh-5rem)]`}
    >
      {bar}
      <div key={journey.position} className={stage}>
        {header}
        {step.kind === "progress" ? (
          <>
            {body()}
            <ProgressLines
              key={journey.enteredAt}
              lines={words.lines ?? []}
              from={journey.enteredAt}
              milliseconds={step.milliseconds}
            />
          </>
        ) : (
          <div className="grid flex-1 content-start gap-6">
            {body()}
            {journey.problem && step.kind === "question" ? (
              <p role="alert" className="text-sm text-destructive">
                {copy.problem(journey.problem, answerLimits(step))}
              </p>
            ) : null}
          </div>
        )}
      </div>
      <div
        data-pinned-action
        className="grid min-h-10 gap-3 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:bg-background max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:ml-auto"
      >
        {step.kind === "progress" ? (
          <WhenProgressDone
            key={journey.enteredAt}
            lines={(words.lines ?? []).length}
            from={journey.enteredAt}
            milliseconds={step.milliseconds}
          >
            {continueButton}
          </WhenProgressDone>
        ) : (
          continueButton
        )}
        {secondButton}
      </div>
    </form>
  );
}
