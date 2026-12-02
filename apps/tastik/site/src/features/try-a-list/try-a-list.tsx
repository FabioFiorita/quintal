"use client";

import { translator, type Locale } from "@tastik/i18n";
import { useState, type FormEvent } from "react";
import { Button } from "../../ui/button.tsx";
import { Checkbox } from "../../ui/checkbox.tsx";
import { SegmentedControl } from "../../ui/segmented-control.tsx";
import { Stepper } from "../../ui/stepper.tsx";
import { TextInput } from "../../ui/text-input.tsx";
import { analytics } from "../../integrations/startup.ts";
import { examples } from "./examples.ts";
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

function openAll(locale: Locale) {
  const seeds = examples(translator(locale));
  return Object.fromEntries(listTypes.map((type) => [type, openList(type, seeds[type])])) as Record<
    ListType,
    List
  >;
}

export function TryAList({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const [type, setType] = useState<ListType>("calculator");
  const [lists, setLists] = useState(() => openAll(locale));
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
        className="group flex min-h-14 items-center gap-3 border-b border-hairline py-1.5 data-arrive:animate-arrive"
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
        <span className="flex-1 truncate group-data-done:text-text-quiet group-data-done:line-through">
          {entry.name}
        </span>
        {entry.type === "stepper" ? (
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
        {entry.type === "calculator" ? (
          <span className="font-semibold">{number.format(entry.value)}</span>
        ) : null}
        {entry.type === "kanban" && nextStage !== undefined ? (
          <Button
            tone="pill"
            onClick={() => change(advance(list, entry.id))}
            aria-label={t("try.moveTo", {
              name: entry.name,
              stage: t(`try.stage.${entry.stage}`),
              next: t(`try.stage.${nextStage}`),
            })}
          >
            {t(`try.stage.${entry.stage}`)}
          </Button>
        ) : null}
      </li>
    );
  }

  return (
    <div className="grid gap-4">
      <SegmentedControl
        label={t("try.kinds")}
        value={type}
        options={listTypes.map((kind) => ({ value: kind, label: t(`try.kind.${kind}`) }))}
        onValueChange={(value) => {
          analytics.kindChosen(value);
          setType(value);
          setFresh(undefined);
        }}
      />

      <div className="flex min-h-100 flex-col gap-2 rounded-card bg-card p-5 ring-1 ring-hairline">
        <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-[22px] font-bold tracking-[-0.02em]">{list.name}</h2>
          <p className="text-[15px] text-text-quiet" aria-live="polite">
            {t("try.progress", done)}
          </p>
        </header>

        {list.type === "kanban" ? (
          <Kanban
            list={list}
            locale={locale}
            fresh={fresh}
            onArrange={(next) => change(arrange(list, next))}
          />
        ) : (
          <ul className="grid content-start">{list.items.map(row)}</ul>
        )}

        {list.total ? (
          <p className="flex items-baseline justify-between pt-1 text-[22px] font-bold">
            <span>{t("try.total")}</span>
            <span className="text-accent">{number.format(total(list))}</span>
          </p>
        ) : null}

        <form className="mt-auto flex gap-2 pt-1" onSubmit={submit}>
          <TextInput
            value={draft}
            onChange={setDraft}
            placeholder={t("try.addPlaceholder")}
            label={t("try.newItem")}
          />
          <Button tone="solid" type="submit">
            {t("try.add")}
          </Button>
        </form>
      </div>

      <p className="min-h-[3em] text-[15px] text-text-quiet">
        {list.note} {t("try.unsaved")}
      </p>
    </div>
  );
}
