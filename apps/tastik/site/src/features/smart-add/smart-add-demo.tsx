"use client";

import { useLoop } from "@quintal/landing/web";
import { numbers, translator, type Locale } from "@tastik/i18n";
import { Name, Panel, Row, Tick } from "../../ui/demo-parts.tsx";
import { SparklesIcon } from "../../ui/icons.ts";

export function SmartAddDemo({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const number = numbers(locale);
  const items = [
    { name: t("try.groceries.milk"), count: 1 },
    { name: t("smart.eggs"), count: 24 },
    { name: t("try.groceries.bread"), count: 1 },
    { name: t("try.groceries.coffee"), count: 1 },
    { name: t("try.groceries.soap"), count: 1 },
  ];
  const { ref, step } = useLoop<HTMLDivElement>(6, 1300);
  const pressed = step === 3;
  const made = step <= 1 || step >= 4;
  return (
    <div ref={ref} aria-hidden="true" className="grid gap-3">
      <p className="max-w-[24rem] animate-arrive justify-self-start rounded-[18px_18px_18px_6px] bg-muted px-4 py-3 text-[15px] italic">
        {t("smart.note")}
      </p>
      <span
        data-pressed={pressed ? "" : undefined}
        data-made={made ? "" : undefined}
        className="inline-flex w-fit items-center gap-1.5 justify-self-center rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-foreground/15 transition-[background-color,color,scale] duration-300 data-made:text-selected data-made:ring-primary/30 data-pressed:scale-105 data-pressed:bg-primary/15 data-pressed:text-selected data-pressed:ring-primary/40"
      >
        <SparklesIcon className="size-4" />
        {t("smartAdd.action")}
      </span>
      <Panel title={t("try.groceries.name")}>
        <ul className="min-h-[14.5rem]">
          {made
            ? items.map((item) => (
                <Row
                  key={item.name}
                  className="animate-arrive nth-2:[animation-delay:120ms] nth-3:[animation-delay:240ms] nth-4:[animation-delay:360ms] nth-5:[animation-delay:480ms]"
                >
                  <Tick done={false} />
                  <Name>{item.name}</Name>
                  {item.count > 1 ? (
                    <span className="min-w-8 rounded-md bg-primary/12 px-2 py-0.5 text-center text-sm font-semibold text-selected tabular-nums">
                      {number(item.count)}
                    </span>
                  ) : null}
                </Row>
              ))
            : items.map((item) => (
                <Row key={`ghost-${item.name}`}>
                  <span className="h-3 w-2/3 rounded-full bg-muted" />
                </Row>
              ))}
        </ul>
      </Panel>
    </div>
  );
}
