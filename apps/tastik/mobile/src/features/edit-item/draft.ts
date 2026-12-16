import { limits, newItemDefaults, type Item, type ItemKind, type Stage } from "@tastik/contracts";
import { amountInput, type Locale } from "@tastik/i18n";
import { parseAmount, parseQuantity, validName } from "../lists/problems.ts";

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

export type DraftProblem = "name" | "number" | "url";

export function draftOf(
  item: Item | undefined,
  kind: ItemKind,
  name = "",
  tagId: string | null = null,
  locale?: Locale,
): ItemDraft {
  return {
    name: item?.name ?? name,
    notes: item?.notes ?? "",
    url: item?.url ?? "",
    kind: item?.kind ?? kind,
    count: String(item?.kind === "stepper" ? item.count : newItemDefaults.stepper.count),
    step: String(item?.kind === "stepper" ? item.step : newItemDefaults.stepper.step),
    amount:
      item?.kind === "calculator"
        ? amountInput(item.amount, locale)
        : String(newItemDefaults.calculator.amount),
    stage: item?.kind === "kanban" ? item.stage : newItemDefaults.kanban.stage,
    tagId: item ? item.tagId : tagId,
  };
}

export function nextDraft(draft: ItemDraft): ItemDraft {
  return { ...draftOf(undefined, draft.kind, "", draft.tagId), stage: draft.stage };
}

export function parseLink(value: string): string | null | undefined {
  const text = value.trim();
  if (text === "") return null;
  const valid =
    text.length <= limits.urlLength && /^https?:\/\/\S+$/i.test(text) && URL.canParse(text);
  return valid ? text : undefined;
}

export function linkHost(url: string): string {
  return URL.canParse(url) ? new URL(url).host.replace(/^www\./, "") : url;
}

export function draftFields(draft: ItemDraft): DraftFields | DraftProblem {
  const name = validName(draft.name);
  if (!name) return "name";
  const url = parseLink(draft.url);
  if (url === undefined) return "url";
  const base = {
    name,
    notes: draft.notes.slice(0, limits.notesLength),
    url,
    kind: draft.kind,
    tagId: draft.tagId,
  };
  switch (draft.kind) {
    case "stepper": {
      const count = parseQuantity(draft.count, { min: 0, max: limits.count });
      const step = parseQuantity(draft.step, { min: 0, max: limits.step, aboveZero: true });
      if (count === undefined || step === undefined) return "number";
      return { ...base, count, step };
    }
    case "calculator": {
      const amount = parseAmount(draft.amount);
      if (amount === undefined) return "number";
      return { ...base, amount };
    }
    case "kanban":
      return { ...base, stage: draft.stage };
    case "simple":
      return base;
  }
}
