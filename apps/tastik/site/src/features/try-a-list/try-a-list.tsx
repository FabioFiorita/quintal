"use client";

import { useState, type FormEvent } from "react";
import type { Copy, Locale } from "../../copy.ts";
import { fill } from "../../prices.ts";
import { Button } from "../../ui/button.tsx";
import { Checkbox } from "../../ui/checkbox.tsx";
import { SegmentedControl } from "../../ui/segmented-control.tsx";
import { Stepper } from "../../ui/stepper.tsx";
import { TextInput } from "../../ui/text-input.tsx";
import { Kanban } from "./kanban.tsx";
import {
  addItem,
  advance,
  arrange,
  check,
  count,
  listTypes,
  openList,
  progress,
  stages,
  total,
  type Item,
  type List,
  type ListType,
} from "./list.ts";

function openAll(text: Copy["tryList"]) {
  return Object.fromEntries(
    listTypes.map((type) => [type, openList(type, text.examples[type])]),
  ) as Record<ListType, List>;
}

export function TryAList({ locale, text }: { locale: Locale; text: Copy["tryList"] }) {
  const [type, setType] = useState<ListType>("simple");
  const [lists, setLists] = useState(() => openAll(text));
  const [draft, setDraft] = useState("");
  const [fresh, setFresh] = useState<string>();
  const list = lists[type];
  const done = progress(list);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });

  function change(next: List) {
    setLists((current) => ({ ...current, [type]: next }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addItem(list, draft);
    if (next === list) return;
    change(next);
    setFresh(next.items.at(-1)?.id);
    setDraft("");
  }

  function row(entry: Item) {
    const nextStage =
      entry.type === "kanban"
        ? stages[(stages.indexOf(entry.stage) + 1) % stages.length]
        : undefined;
    return (
      <li
        key={entry.id}
        className="group flex min-h-14 items-center gap-3 rounded-[14px] bg-inset py-1.5 pr-1.5 pl-3.5 transition-colors duration-250 data-arrive:animate-arrive data-done:bg-done"
        data-done={entry.type !== "kanban" && entry.done ? "" : undefined}
        data-arrive={entry.id === fresh ? "" : undefined}
      >
        {entry.type === "kanban" ? null : (
          <Checkbox
            checked={entry.done}
            onCheckedChange={(checked) => change(check(list, entry.id, checked))}
            label={entry.name}
          />
        )}
        <span className="flex-1 truncate group-data-done:text-text-quiet group-data-done:line-through group-data-done:decoration-hairline">
          {entry.name}
        </span>
        {entry.type === "stepper" ? (
          <Stepper
            size="list"
            value={entry.value}
            step={entry.step}
            locale={locale}
            label={entry.name}
            fewer={fill(text.fewer, { name: entry.name })}
            more={fill(text.more, { name: entry.name })}
            onValueChange={(value) => change(count(list, entry.id, value))}
          />
        ) : null}
        {entry.type === "calculator" ? (
          <span
            className="pr-3 font-medium tabular-nums data-negative:text-refund"
            data-negative={entry.value < 0 ? "" : undefined}
          >
            {number.format(entry.value)}
          </span>
        ) : null}
        {entry.type === "kanban" && nextStage !== undefined ? (
          <Button
            tone="pill"
            onClick={() => change(advance(list, entry.id))}
            aria-label={fill(text.moveTo, {
              name: entry.name,
              stage: text.stages[entry.stage],
              next: text.stages[nextStage],
            })}
          >
            {text.stages[entry.stage]}
          </Button>
        ) : null}
      </li>
    );
  }

  return (
    <div className="grid gap-4">
      <SegmentedControl
        label={text.kinds}
        value={type}
        options={listTypes.map((kind) => ({ value: kind, label: text.labels[kind] }))}
        onValueChange={(value) => {
          setType(value);
          setFresh(undefined);
        }}
      />

      <div className="flex min-h-100 flex-col gap-3 rounded-card bg-card p-5 ring-1 ring-hairline">
        <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-[24px] font-bold tracking-[-0.02em]">{list.name}</h3>
          <p className="text-[15px] text-text-quiet" aria-live="polite">
            {fill(text.progress, done)}
          </p>
        </header>

        {list.type === "kanban" ? (
          <Kanban
            list={list}
            text={text}
            fresh={fresh}
            onArrange={(next) => change(arrange(list, next))}
          />
        ) : (
          <ul className="grid content-start gap-1.5">{list.items.map(row)}</ul>
        )}

        {list.total ? (
          <p className="flex justify-between pt-1 pr-4.5 pl-3.5 font-semibold">
            <span>{text.total}</span>
            <span className="tabular-nums">{number.format(total(list))}</span>
          </p>
        ) : null}

        <form className="mt-auto flex gap-2 pt-1" onSubmit={submit}>
          <TextInput
            value={draft}
            onChange={setDraft}
            placeholder={text.addPlaceholder}
            label={text.newItem}
          />
          <Button tone="solid" type="submit">
            {text.add}
          </Button>
        </form>
      </div>

      <p className="min-h-[3em] text-[15px] text-text-quiet">{list.note}</p>
    </div>
  );
}
