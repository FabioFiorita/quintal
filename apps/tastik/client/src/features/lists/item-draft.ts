import {
  createItemSchema,
  isEdit,
  newItemDefaults,
  newItemKind,
  updateItemSchema,
  type Item,
  type ItemKind,
  type ListDetail,
  type Stage,
  type UpdateItem,
} from "@tastik/contracts";
import { changedFields } from "./changed-fields.ts";

export interface ItemDraft<Typed = number | null> {
  readonly name: string;
  readonly notes: string;
  readonly url: string;
  readonly tagId: string | null;
  readonly kind: ItemKind;
  readonly count: Typed;
  readonly step: Typed;
  readonly amount: Typed;
  readonly stage: Stage;
}

const { stepper, calculator, kanban } = newItemDefaults;

export function itemDraft(item: Item): ItemDraft<number> {
  return {
    name: item.name,
    notes: item.notes,
    url: item.url ?? "",
    tagId: item.tagId,
    kind: item.kind,
    count: "count" in item ? item.count : stepper.count,
    step: "step" in item ? item.step : stepper.step,
    amount: "amount" in item ? item.amount : calculator.amount,
    stage: "stage" in item ? item.stage : kanban.stage,
  };
}

export function newItemDraft(
  list: ListDetail,
  { name = "", tagId = null }: { name?: string | undefined; tagId?: string | null | undefined },
): ItemDraft<number> {
  return {
    name,
    notes: "",
    url: "",
    tagId,
    kind: newItemKind(list.kind),
    count: stepper.count,
    step: stepper.step,
    amount: calculator.amount,
    stage: kanban.stage,
  };
}

function kindFields({ kind, count, step, amount, stage }: ItemDraft) {
  switch (kind) {
    case "stepper":
      return { count, step };
    case "calculator":
      return { count, amount };
    case "kanban":
      return { stage };
    case "simple":
      return {};
  }
}

const newItemSchema = createItemSchema.omit({ id: true });

export function newItemFrom(list: ListDetail, draft: ItemDraft) {
  return newItemSchema.safeParse({
    name: draft.name,
    notes: draft.notes === "" ? undefined : draft.notes,
    url: draft.url.trim() === "" ? undefined : draft.url,
    tagId: draft.tagId,
    ...(list.kind === "multi" ? { kind: draft.kind } : {}),
    ...kindFields(draft),
  });
}

export function itemChangesFrom(original: Item, draft: ItemDraft) {
  const { name, notes, tagId, kind } = draft;
  const url = draft.url.trim() === "" ? null : draft.url;
  return updateItemSchema
    .transform((fields): UpdateItem => {
      const changes = changedFields(original, fields);
      return isEdit(changes) ? { ...changes, version: original.version } : changes;
    })
    .safeParse({ name, notes, url, tagId, kind, ...kindFields(draft) });
}
