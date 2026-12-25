import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { itemChangesFrom, itemDraft, type ItemDraft } from "@tastik/client";
import { limits, type Item, type UpdateItem } from "@tastik/contracts";
import { amountInput, type Locale } from "@tastik/i18n";
import { readNumber, writeNumber } from "../../ui/numbers.ts";

export type TypedDraft = ItemDraft<string>;

const checkedFields = ["name", "url", "amount", "count", "step"] as const;

export type DraftProblem = (typeof checkedFields)[number];

export function typedDraft(item: Item, locale: Locale): TypedDraft {
  const { count, step, amount, ...draft } = itemDraft(item);
  return {
    ...draft,
    count: writeNumber(count, locale),
    step: writeNumber(step, locale),
    amount: item.kind === "calculator" ? amountInput(amount, locale) : writeNumber(amount, locale),
  };
}

export function changesTyped(
  original: Item,
  draft: TypedDraft,
  locale: Locale,
): UpdateItem | DraftProblem {
  const read = itemChangesFrom(original, {
    ...draft,
    notes: cutBetweenCharacters(draft.notes, limits.notesLength),
    count: readNumber(draft.count, locale) ?? null,
    step: readNumber(draft.step, locale) ?? null,
    amount: readNumber(draft.amount, locale, { signed: true }) ?? null,
  });
  if (read.success) return read.data;
  const wrong = read.error.issues.map(({ path }) => path[0]);
  return checkedFields.find((field) => wrong.includes(field)) ?? "name";
}
