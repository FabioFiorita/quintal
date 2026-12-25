import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import {
  isLink,
  limits,
  newItemDefaults,
  updateItemSchema,
  type Item,
  type ItemKind,
  type Stage,
} from "@tastik/contracts";
import { amountInput, type Locale } from "@tastik/i18n";
import { readNumber, writeNumber } from "../../ui/numbers.ts";
import { validName } from "../lists/problems.ts";

export interface ItemDraft {
  readonly name: string;
  readonly notes: string;
  readonly url: string;
  readonly kind: ItemKind;
  readonly count: string;
  readonly step: string;
  readonly amount: string;
  readonly stage: Stage;
  readonly tagId: string | null;
}

export interface DraftFields {
  readonly name: string;
  readonly notes: string;
  readonly url: string | null;
  readonly kind: ItemKind;
  readonly tagId: string | null;
  readonly count?: number;
  readonly step?: number;
  readonly amount?: number;
  readonly stage?: Stage;
}

export type DraftProblem = "name" | "count" | "step" | "amount" | "url";

export function draftOf(item: Item, locale: Locale): ItemDraft {
  return {
    name: item.name,
    notes: item.notes,
    url: item.url ?? "",
    kind: item.kind,
    count: writeNumber("count" in item ? item.count : newItemDefaults.stepper.count, locale),
    step: writeNumber(item.kind === "stepper" ? item.step : newItemDefaults.stepper.step, locale),
    amount:
      item.kind === "calculator"
        ? amountInput(item.amount, locale)
        : String(newItemDefaults.calculator.amount),
    stage: item.kind === "kanban" ? item.stage : newItemDefaults.kanban.stage,
    tagId: item.tagId,
  };
}

export function parseLink(value: string): string | null | undefined {
  const text = value.trim();
  if (text === "") return null;
  const valid = text.length <= limits.urlLength && isLink(text);
  return valid ? text : undefined;
}

export function linkHost(url: string): string {
  return URL.canParse(url) ? new URL(url).host.replace(/^www\./, "") : url;
}

function numberIn(field: "count" | "step" | "amount", text: string, locale: Locale) {
  const typed = readNumber(text, locale, { signed: field === "amount" });
  return updateItemSchema.shape[field].safeParse(typed).data;
}

export function draftFields(draft: ItemDraft, locale: Locale): DraftFields | DraftProblem {
  const name = validName(draft.name);
  if (!name) return "name";
  const url = parseLink(draft.url);
  if (url === undefined) return "url";
  const base = {
    name,
    notes: cutBetweenCharacters(draft.notes, limits.notesLength),
    url,
    kind: draft.kind,
    tagId: draft.tagId,
  };
  switch (draft.kind) {
    case "stepper": {
      const count = numberIn("count", draft.count, locale);
      const step = numberIn("step", draft.step, locale);
      if (count === undefined) return "count";
      if (step === undefined) return "step";
      return { ...base, count, step };
    }
    case "calculator": {
      const amount = numberIn("amount", draft.amount, locale);
      const count = numberIn("count", draft.count, locale);
      if (amount === undefined) return "amount";
      if (count === undefined) return "count";
      return { ...base, amount, count };
    }
    case "kanban":
      return { ...base, stage: draft.stage };
    case "simple":
      return base;
  }
}
