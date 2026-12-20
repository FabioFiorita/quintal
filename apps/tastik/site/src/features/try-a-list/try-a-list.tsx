"use client";

import { around } from "@quintal/landing/contracts";
import { ChoiceChips, type Choice } from "@quintal/landing/web";
import { isDone, limits, listTotal } from "@tastik/contracts";
import { translator, type Locale, numbers } from "@tastik/i18n";
import { AmountInput } from "@tastik/web/amount-input";
import { useState, type FormEvent } from "react";
import { Button } from "@quintal/ui/shadcn/button";
import { Card, CardContent } from "@quintal/ui/shadcn/card";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Input } from "@quintal/ui/shadcn/input";
import { Stepper } from "../../ui/stepper.tsx";
import { RollingNumber } from "../../ui/rolling-number.tsx";
import {
  HouseIcon,
  LuggageIcon,
  ReceiptTextIcon,
  ShoppingCartIcon,
  SquareKanbanIcon,
} from "../../ui/icons.ts";
import { analytics } from "../../integrations/startup.ts";
import { choiceKinds, examples, listChoices, type ListChoice } from "./examples.ts";
import { Kanban } from "./kanban.tsx";
import {
  addItem,
  advance,
  arrange,
  check,
  count,
  openList,
  progress,
  setAmount,
  type Item,
  type List,
} from "./list.ts";
import { StageCircle } from "./stage-circle.tsx";

const doneMarker = "\u2060\u2063\u2060";

const rowDelays = [
  "[animation-delay:0ms]",
  "[animation-delay:45ms]",
  "[animation-delay:90ms]",
  "[animation-delay:135ms]",
  "[animation-delay:180ms]",
  "[animation-delay:225ms]",
];

const icons = {
  groceries: ShoppingCartIcon,
  trip: LuggageIcon,
  split: ReceiptTextIcon,
  project: SquareKanbanIcon,
  household: HouseIcon,
};

function openAll(locale: Locale): Record<ListChoice, List> {
  const seeds = examples(translator(locale));
  const open = (choice: ListChoice) => openList(choiceKinds[choice], seeds[choice]);
  return {
    groceries: open("groceries"),
    trip: open("trip"),
    split: open("split"),
    project: open("project"),
    household: open("household"),
  };
}

export function TryAList({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const choices: Choice<ListChoice>[] = listChoices.map((choice) => ({
    value: choice,
    label: t(`try.${choice}`),
    icon: icons[choice],
  }));
  const [choice, setChoice] = useState<ListChoice>("split");
  const [lists, setLists] = useState(() => openAll(locale));
  const [draft, setDraft] = useState("");
  const [fresh, setFresh] = useState<string>();
  const list = lists[choice];
  const done = progress(list);
  const number = numbers(locale);
  const progressParts = around(
    t("try.progress", { done: doneMarker, total: done.total }),
    doneMarker,
  );

  function change(next: List) {
    setLists((current) => ({ ...current, [choice]: next }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addItem(list, draft);
    if (next === list) return;
    change(next);
    setFresh(next.items.at(-1)?.id);
    setDraft("");
  }

  function row(entry: Item, index: number) {
    return (
      <li
        key={entry.id}
        className={`group flex min-h-14 animate-arrive items-center gap-3 border-b py-1.5 last:border-b-0 ${entry.id === fresh ? "" : rowDelays[Math.min(index, rowDelays.length - 1)]}`}
        data-done={isDone(entry) ? "" : undefined}
      >
        {entry.kind === "kanban" ? (
          <StageCircle
            name={entry.name}
            stage={entry.stage}
            t={t}
            onAdvance={() => change(advance(list, entry.id))}
          />
        ) : (
          <Checkbox
            className="size-5"
            checked={entry.done}
            onCheckedChange={(checked) => change(check(list, entry.id, checked === true))}
            aria-label={entry.name}
          />
        )}
        <span className="flex-1 truncate">
          <span className="bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_58%] bg-no-repeat transition-[background-size,color] duration-300 ease-(--ease-settle) group-data-done:bg-size-[100%_1.5px] group-data-done:text-muted-foreground">
            {entry.name}
          </span>
        </span>
        {entry.kind === "stepper" ? (
          <Stepper
            value={entry.value}
            step={entry.step}
            locale={locale}
            label={entry.name}
            fewer={t("try.fewer", { name: entry.name })}
            more={t("try.more", { name: entry.name })}
            onValueChange={(value) => change(count(list, entry.id, value))}
          />
        ) : null}
        {entry.kind === "calculator" ? (
          <AmountInput
            value={entry.amount}
            text={numbers(locale, "amount")(entry.amount)}
            locale={locale}
            label={t("list.amount", { name: entry.name })}
            min={-limits.amount}
            max={limits.amount}
            onCommit={(amount) => change(setAmount(list, entry.id, amount))}
          />
        ) : null}
      </li>
    );
  }

  return (
    <div className="grid animate-rise gap-4 [animation-delay:240ms]">
      <ChoiceChips
        label={t("try.choices")}
        choices={choices}
        value={choice}
        onChoose={(value) => {
          analytics.heroChoiceChosen(value);
          setChoice(value);
          setFresh(undefined);
        }}
      />

      <Card className="min-h-112">
        <CardContent className="flex flex-1 flex-col gap-3">
          <header className="grid gap-0.5">
            <h2
              key={choice}
              className="animate-settle font-heading text-xl font-semibold tracking-tight"
            >
              {list.name}
            </h2>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-muted-foreground">
              <p>{t(`try.kind.${list.type}`)}</p>
              <p aria-live="polite">
                {progressParts ? (
                  <>
                    {progressParts[0]}
                    <RollingNumber value={done.done} text={number(done.done)} />
                    {progressParts[1]}
                  </>
                ) : (
                  t("try.progress", done)
                )}
              </p>
            </div>
          </header>

          {list.type === "kanban" ? (
            <div className="animate-arrive">
              <Kanban
                list={list}
                locale={locale}
                fresh={fresh}
                onArrange={(next) => change(arrange(list, next))}
              />
            </div>
          ) : (
            <ul key={choice} className="grid content-start">
              {list.items.map(row)}
            </ul>
          )}

          {list.total ? (
            <p className="flex items-baseline justify-between border-t pt-3 font-heading text-xl font-semibold">
              <span>{t("try.total")}</span>
              <RollingNumber
                value={listTotal(list.items)}
                text={numbers(locale, "amount")(listTotal(list.items))}
                className="text-selected"
              />
            </p>
          ) : null}

          <form className="mt-auto flex gap-2 pt-1" onSubmit={submit}>
            <Input
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              autoComplete="off"
              placeholder={t("try.addPlaceholder")}
              aria-label={t("try.newItem")}
            />
            <Button type="submit" variant="outline">
              {t("try.add")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <p key={choice} className="min-h-[3lh] animate-arrive text-sm text-muted-foreground">
        {list.note} {t("try.unsaved")}
      </p>
    </div>
  );
}
