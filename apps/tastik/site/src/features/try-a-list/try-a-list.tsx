"use client";

import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Input } from "@ui-sdk/react/input";
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useState, type FormEvent } from "react";
import type { Copy, Locale } from "../../copy.ts";
import { fill } from "../../prices.ts";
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
        className={entry.id === fresh ? "row arrive" : "row"}
        data-done={entry.type !== "kanban" && entry.done ? "" : undefined}
      >
        {entry.type === "kanban" ? null : (
          <Checkbox
            className="check"
            checked={entry.done}
            onCheckedChange={(checked) => change(check(list, entry.id, checked === true))}
            aria-label={entry.name}
          >
            <CheckboxIndicator className="tick" aria-hidden="true" />
          </Checkbox>
        )}
        <span className="name">{entry.name}</span>
        {entry.type === "stepper" ? (
          <NumberInput
            className="step"
            value={entry.value}
            min={0}
            step={entry.step}
            locale={locale}
            onValueChange={(value) => change(count(list, entry.id, value ?? 0))}
          >
            <NumberInputGroup className="step-group">
              <NumberInputDecrement aria-label={fill(text.fewer, { name: entry.name })}>
                −
              </NumberInputDecrement>
              <NumberInputControl className="count" aria-label={entry.name} />
              <NumberInputIncrement aria-label={fill(text.more, { name: entry.name })}>
                +
              </NumberInputIncrement>
            </NumberInputGroup>
          </NumberInput>
        ) : null}
        {entry.type === "calculator" ? (
          <span className="amount" data-negative={entry.value < 0 ? "" : undefined}>
            {number.format(entry.value)}
          </span>
        ) : null}
        {entry.type === "kanban" && nextStage !== undefined ? (
          <Button
            className="stage"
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
    <div className="try">
      <div className="kinds-scroll">
        <SegmentedControl
          className="kinds"
          aria-label={text.kinds}
          value={type}
          onValueChange={(value) => {
            if (value === null) return;
            setType(value as ListType);
            setFresh(undefined);
          }}
        >
          <SegmentedControlIndicator className="kinds-indicator" />
          {listTypes.map((kind) => (
            <SegmentedControlItem key={kind} value={kind} className="kind">
              {text.labels[kind]}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>

      <div className="sheet">
        <header className="sheet-head">
          <h3>{list.name}</h3>
          <p aria-live="polite">{fill(text.progress, done)}</p>
        </header>

        {list.type === "kanban" ? (
          <Kanban
            list={list}
            text={text}
            fresh={fresh}
            onArrange={(next) => change(arrange(list, next))}
          />
        ) : (
          <ul className="rows">{list.items.map(row)}</ul>
        )}

        {list.total ? (
          <p className="total">
            <span>{text.total}</span>
            <span className="num">{number.format(total(list))}</span>
          </p>
        ) : null}

        <form className="add" onSubmit={submit}>
          <Input
            className="add-input"
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            placeholder={text.addPlaceholder}
            aria-label={text.newItem}
            autoComplete="off"
          />
          <Button type="submit" className="add-button">
            {text.add}
          </Button>
        </form>
      </div>

      <p className="kind-note">{list.note}</p>
    </div>
  );
}
