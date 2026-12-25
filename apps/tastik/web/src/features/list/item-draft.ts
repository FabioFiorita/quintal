import { itemEdits } from "@tastik/client";
import {
  createItemSchema,
  newItemDefaults,
  updateItemSchema,
  type Item,
  type ItemKind,
  type ListDetail,
  type Stage,
} from "@tastik/contracts";

export interface Draft {
  readonly name: string;
  readonly notes: string;
  readonly url: string;
  readonly tagId: string | null;
  readonly kind: ItemKind;
  readonly count: number | null;
  readonly step: number | null;
  readonly amount: number | null;
  readonly stage: Stage;
}

function kindValues(item: Item | undefined): Pick<Draft, "count" | "step" | "amount" | "stage"> {
  const { stepper, calculator, kanban } = newItemDefaults;
  const unset = {
    count: stepper.count,
    step: stepper.step,
    amount: calculator.amount,
    stage: kanban.stage,
  };
  switch (item?.kind) {
    case "stepper":
      return { ...unset, count: item.count, step: item.step };
    case "calculator":
      return { ...unset, count: item.count, amount: item.amount };
    case "kanban":
      return { ...unset, stage: item.stage };
    default:
      return unset;
  }
}

export function draftOf(
  item: Item | undefined,
  list: ListDetail,
  tagId?: string,
  name?: string,
): Draft {
  const kind = item?.kind ?? (list.kind === "multi" ? "simple" : list.kind);
  return {
    name: item?.name ?? name ?? "",
    notes: item?.notes ?? "",
    url: item?.url ?? "",
    tagId: item?.tagId ?? tagId ?? null,
    kind,
    ...kindValues(item),
  };
}

function kindFields(draft: Draft) {
  switch (draft.kind) {
    case "stepper":
      return { count: draft.count, step: draft.step };
    case "calculator":
      return { count: draft.count, amount: draft.amount };
    case "kanban":
      return { stage: draft.stage };
    case "simple":
      return {};
  }
}

export function changesFrom(item: Item, draft: Draft) {
  const { name, notes, tagId, kind } = draft;
  const url = draft.url.trim() === "" ? null : draft.url;
  return updateItemSchema.safeParse(
    itemEdits(item, { name, notes, url, tagId, kind, ...kindFields(draft) }),
  );
}

const newItemSchema = createItemSchema.omit({ id: true });

export function parseNewItem(list: ListDetail, draft: Draft) {
  return newItemSchema.safeParse({
    name: draft.name,
    notes: draft.notes === "" ? undefined : draft.notes,
    url: draft.url.trim() === "" ? undefined : draft.url,
    tagId: draft.tagId,
    ...(list.kind === "multi" ? { kind: draft.kind } : {}),
    ...kindFields(draft),
  });
}
