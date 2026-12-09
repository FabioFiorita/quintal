"use client";

import { useLoop } from "@quintal/landing/web";
import { stages, type Stage } from "@tastik/contracts";
import { numbers, translator, type Locale } from "@tastik/i18n";
import type { ReactNode } from "react";
import { around } from "../../text.ts";
import { Count, Name, Panel, Row, Tick } from "../../ui/demo-parts.tsx";
import { RollingNumber } from "../../ui/rolling-number.tsx";
import { listTypes, type ListType } from "../try-a-list/list.ts";

const doneMarker = "⁠⁣⁠";

function Progress({ locale, done, total }: { locale: Locale; done: number; total: number }) {
  const t = translator(locale);
  const parts = around(t("try.progress", { done: doneMarker, total }), doneMarker);
  if (!parts) return t("try.progress", { done, total });
  return (
    <>
      {parts[0]}
      <RollingNumber value={done} text={numbers(locale)(done)} />
      {parts[1]}
    </>
  );
}

const simpleSteps = [
  [true, false, false, false],
  [true, true, false, false],
  [true, true, true, false],
  [true, true, true, true],
  [true, true, true, true],
];

function SimpleDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const items = [
    t("example.simple.passport"),
    t("example.simple.jacket"),
    t("example.simple.shoes"),
    t("example.simple.charger"),
  ];
  const { ref, step } = useLoop<HTMLDivElement>(simpleSteps.length);
  const done = simpleSteps[step] ?? [];
  return (
    <div ref={ref}>
      <Panel
        title={t("example.simple.name")}
        aside={<Progress locale={locale} done={done.filter(Boolean).length} total={items.length} />}
      >
        <ul>
          {items.map((item, index) => (
            <Row key={item}>
              <Tick done={done[index] ?? false} />
              <Name done={done[index]}>{item}</Name>
            </Row>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

const stepperSteps = [
  { values: [4, 12, 1], pressed: -1 },
  { values: [5, 12, 1], pressed: 0 },
  { values: [6, 12, 1], pressed: 0 },
  { values: [6, 18, 1], pressed: 1 },
  { values: [6, 18, 1], pressed: -1 },
];

function StepperDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const number = numbers(locale);
  const items = [
    t("example.stepper.lemons"),
    t("example.stepper.eggs"),
    t("example.stepper.oatMilk"),
  ];
  const { ref, step } = useLoop<HTMLDivElement>(stepperSteps.length);
  const { values, pressed } = stepperSteps[step] ?? stepperSteps[0]!;
  return (
    <div ref={ref}>
      <Panel title={t("example.stepper.name")}>
        <ul>
          {items.map((item, index) => (
            <Row key={item}>
              <Name>{item}</Name>
              <Count
                value={values[index] ?? 0}
                text={number(values[index] ?? 0)}
                pressed={pressed === index}
              />
            </Row>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

const amounts = [420, 36.8, 88, -24];
const calculatorSteps = [2, 3, 4, 4];

function CalculatorDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const number = numbers(locale);
  const items = [
    t("example.calculator.flat"),
    t("example.calculator.train"),
    t("example.calculator.dinner"),
    t("example.calculator.refund"),
  ];
  const { ref, step } = useLoop<HTMLDivElement>(calculatorSteps.length);
  const shown = calculatorSteps[step] ?? 2;
  const sum = amounts.slice(0, shown).reduce((total, amount) => total + amount, 0);
  return (
    <div ref={ref}>
      <Panel title={t("example.calculator.name")}>
        <ul className="min-h-[11rem]">
          {items.slice(0, shown).map((item, index) => (
            <Row key={item} className="animate-arrive">
              <Name>{item}</Name>
              <span className="font-semibold tabular-nums">{number(amounts[index] ?? 0)}</span>
            </Row>
          ))}
        </ul>
        <p className="flex items-baseline justify-between border-t border-border pt-2 pb-1 font-heading text-lg font-semibold">
          <span>{t("try.total")}</span>
          <RollingNumber value={sum} text={number(sum)} className="text-selected tabular-nums" />
        </p>
      </Panel>
    </div>
  );
}

const kanbanSteps: { stages: Stage[]; lifted: number }[] = [
  { stages: ["todo", "todo", "doing", "done"], lifted: -1 },
  { stages: ["todo", "todo", "doing", "done"], lifted: 0 },
  { stages: ["doing", "todo", "doing", "done"], lifted: -1 },
  { stages: ["doing", "todo", "doing", "done"], lifted: 2 },
  { stages: ["doing", "todo", "done", "done"], lifted: -1 },
  { stages: ["doing", "todo", "done", "done"], lifted: -1 },
];

function KanbanDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const items = [
    t("example.kanban.sink"),
    t("example.kanban.ceiling"),
    t("example.kanban.plumber"),
    t("example.kanban.tiles"),
  ];
  const { ref, step } = useLoop<HTMLDivElement>(kanbanSteps.length, 1100);
  const { stages: placed, lifted } = kanbanSteps[step] ?? kanbanSteps[0]!;
  return (
    <div ref={ref}>
      <Panel title={t("example.kanban.name")}>
        <div className="grid grid-cols-3 gap-2 pt-1 pb-2">
          {stages.map((stage) => (
            <div
              key={stage}
              className="grid min-h-36 content-start gap-1.5 rounded-lg bg-muted/60 p-1.5"
            >
              <p className="px-1 pt-0.5 text-xs font-medium text-muted-foreground">
                {t(`try.stage.${stage}`)}
              </p>
              {items.map((item, index) =>
                placed[index] === stage ? (
                  <span
                    key={`${item}-${stage}`}
                    data-lifted={lifted === index ? "" : undefined}
                    data-done={stage === "done" ? "" : undefined}
                    className="block animate-arrive rounded-md bg-card px-2 py-1.5 text-[13px] leading-snug break-words ring-1 ring-foreground/10 transition-[rotate,translate,box-shadow] duration-300 ease-(--ease-settle) data-done:text-muted-foreground data-lifted:-translate-y-0.5 data-lifted:rotate-2 data-lifted:shadow-lg data-lifted:ring-2 data-lifted:ring-primary/60 sm:text-sm"
                  >
                    {item}
                  </span>
                ) : null,
              )}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

const multiSteps = [
  { van: false, boxes: 20, books: "doing" as Stage, pressed: false },
  { van: true, boxes: 20, books: "doing" as Stage, pressed: false },
  { van: true, boxes: 25, books: "doing" as Stage, pressed: true },
  { van: true, boxes: 25, books: "done" as Stage, pressed: false },
  { van: true, boxes: 25, books: "done" as Stage, pressed: false },
];

function MultiDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const number = numbers(locale);
  const { ref, step } = useLoop<HTMLDivElement>(multiSteps.length);
  const state = multiSteps[step] ?? multiSteps[0]!;
  return (
    <div ref={ref}>
      <Panel title={t("example.multi.name")}>
        <ul>
          <Row>
            <Tick done={state.van} />
            <Name done={state.van}>{t("example.multi.van")}</Name>
          </Row>
          <Row>
            <span className="size-5 shrink-0" />
            <Name>{t("example.multi.boxes")}</Name>
            <Count value={state.boxes} text={number(state.boxes)} pressed={state.pressed} />
          </Row>
          <Row>
            <span className="size-5 shrink-0" />
            <Name>{t("example.multi.deposit")}</Name>
            <span className="font-semibold tabular-nums">{number(1500)}</span>
          </Row>
          <Row>
            <span className="size-5 shrink-0" />
            <Name>{t("example.multi.books")}</Name>
            <span
              key={state.books}
              data-done={state.books === "done" ? "" : undefined}
              className="animate-settle rounded-full px-2.5 py-0.5 text-xs font-medium text-foreground ring-1 ring-foreground/15 data-done:bg-primary/10 data-done:text-selected data-done:ring-primary/30"
            >
              {t(`try.stage.${state.books}`)}
            </span>
          </Row>
        </ul>
      </Panel>
    </div>
  );
}

const demos: Record<ListType, (props: { locale: Locale }) => ReactNode> = {
  simple: SimpleDemo,
  stepper: StepperDemo,
  calculator: CalculatorDemo,
  kanban: KanbanDemo,
  multi: MultiDemo,
};

export function FiveKinds({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <ul className="-mx-[max(5vw,16px)] flex snap-x snap-mandatory scroll-px-[max(5vw,16px)] gap-3 overflow-x-auto px-[max(5vw,16px)] pb-2 md:mx-0 md:grid md:grid-flow-row-dense md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-3">
      {listTypes.map((kind) => {
        const Demo = demos[kind];
        return (
          <li
            key={kind}
            data-wide={kind === "kanban" ? "" : undefined}
            className="grid w-[84%] shrink-0 snap-start content-start gap-4 rounded-2xl bg-muted/50 p-4 ring-1 ring-foreground/5 sm:p-5 md:w-auto md:data-wide:col-span-2"
          >
            <div>
              <h3 className="text-2xl font-bold tracking-tight">{t(`try.kind.${kind}`)}</h3>
              <p className="mt-1 text-[15px] text-muted-foreground">{t(`kinds.${kind}.line`)}</p>
            </div>
            <div aria-hidden="true">
              <Demo locale={locale} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
