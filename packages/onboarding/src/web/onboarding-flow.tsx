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

export function OnboardingFlow<const Of extends Flow>(props: WebFlowProps<Of>) {
  return <FlowForOneAccount key={useSignOuts(props.accountReady)} {...props} />;
}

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

type Slots = ReturnType<typeof looseProps>["slots"];
type Step = ReturnType<typeof stepAt>;

function Question({
  step,
  words,
  picked,
  OptionMark,
  problem,
  onChange,
}: {
  step: Extract<Step, { kind: "question" }>;
  words: ReturnType<typeof wordsFor>;
  picked: readonly string[];
  OptionMark: Slots["OptionMark"];
  problem: string | undefined;
  onChange: (values: readonly string[]) => void;
}) {
  const choices = {
    label: words.title,
    options: optionsFor(words, step),
    mark: OptionMark
      ? (option: string, chosen: boolean) => (
          <OptionMark step={step.id} option={option} picked={chosen} />
        )
      : undefined,
  };
  return (
    <>
      {step.choice === "one" ? (
        <OneChoice {...choices} value={picked[0] ?? ""} onChange={(value) => onChange([value])} />
      ) : (
        <ManyChoices {...choices} value={picked} onChange={onChange} />
      )}
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
    </>
  );
}

function StepSlot({
  step,
  slots: { Demo, Tip, Reveal, Form },
  journey: { answers, checked },
}: {
  step: Step;
  slots: Slots;
  journey: Journey;
}) {
  if (step.kind === "demo" && Demo) return <Demo checked={checked} answers={answers} />;
  if (step.kind === "tip" && Tip) return <Tip step={step.id} answers={answers} />;
  if (step.kind === "reveal" && Reveal) return <Reveal answers={answers} />;
  if (step.kind === "form" && Form)
    return <Form step={step.id} answers={answers} checked={checked} />;
  return null;
}

const frame =
  "flex w-full max-w-xl flex-col gap-8 justify-self-center sm:min-h-[min(38rem,calc(100dvh-14rem))] sm:rounded-2xl sm:bg-card sm:p-10 sm:text-card-foreground sm:ring-1 sm:ring-foreground/10";

export interface PaywallProps<Of extends Flow> extends SharedPaywallProps<Of> {
  progress: ReactNode;
}

type WebFlowProps<Of extends Flow> = OnboardingFlowProps<Of, PaywallProps<Of>>;

function SecondButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="lg" onClick={onClick}>
      {label}
    </Button>
  );
}

function useJourney({
  flow,
  slots,
  saved: savedJourney,
  account,
  onEvent,
  onSave,
}: ReturnType<typeof looseProps>) {
  const leftOut = slots.leftOut ?? [];
  const stepDone = slots.stepDone ?? (() => true);
  const [start] = useState(() => ({
    resumed: savedJourney != null,
    journey: resume(flow, savedJourney, { account, now: Date.now(), leftOut, stepDone }),
  }));
  const [journey, setJourney] = useState<Journey>(start.journey);
  useWhenReady(flow.id, () => {
    for (const event of opened(flow, start.journey, start.resumed)) onEvent(event);
  });

  function keep(next: Journey) {
    setJourney(next);
    onSave(saved(flow, next));
  }

  function apply(move: Move) {
    if (move.journey.position !== journey.position) window.scrollTo(0, 0);
    keep(move.journey);
    for (const event of move.events) onEvent(event);
  }

  const step = stepAt(flow, journey.position);
  useWhenReady(`${step.kind}:${account}`, () => {
    const move = followAccount(flow, journey, account, Date.now());
    if (move.journey !== journey) apply(move);
  });

  return { journey, step, firstAnswers: start.journey.answers, leftOut, stepDone, keep, apply };
}

function FlowForOneAccount<const Of extends Flow>(props: WebFlowProps<Of>) {
  const loose = looseProps(props);
  const { flow, copy, slots, onComplete, onSignIn } = loose;
  const { journey, step, firstAnswers, leftOut, stepDone, keep, apply } = useJourney(loose);
  const [accountMode, setAccountMode] = useState<AccountMode>("signUp");
  const form = useForm({
    defaultValues: { answers: firstAnswers },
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
    <SecondButton label={copy.signIn} onClick={onSignIn} />
  ) : copy.skip && canSkip(flow, journey) ? (
    <SecondButton label={copy.skip} onClick={() => apply(skip(flow, journey, Date.now()))} />
  ) : null;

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
          <ProgressLines
            key={journey.enteredAt}
            lines={words.lines ?? []}
            from={journey.enteredAt}
            milliseconds={step.milliseconds}
          />
        ) : (
          <div className="grid flex-1 content-start gap-6">
            {step.kind === "question" ? (
              <form.Field name={`answers.${step.id}`}>
                {(field) => (
                  <Question
                    step={step}
                    words={words}
                    picked={field.state.value ?? []}
                    OptionMark={slots.OptionMark}
                    problem={
                      journey.problem
                        ? copy.problem(journey.problem, answerLimits(step))
                        : undefined
                    }
                    onChange={(values) => {
                      field.handleChange(values);
                      keep(pick(journey, step.id, values));
                    }}
                  />
                )}
              </form.Field>
            ) : (
              <StepSlot step={step} slots={slots} journey={journey} />
            )}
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
