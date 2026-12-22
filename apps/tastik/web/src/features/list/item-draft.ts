import {
  createItemSchema,
  newItemDefaults,
  versionedItemFields,
  type Item,
  type ItemKind,
  type ListDetail,
  type Stage,
  type UpdateItem,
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

function kindFields(draft: Draft): Pick<UpdateItem, "count" | "step" | "amount" | "stage"> {
  switch (draft.kind) {
    case "stepper":
      return { count: draft.count ?? undefined, step: draft.step ?? undefined };
    case "calculator":
      return { count: draft.count ?? undefined, amount: draft.amount ?? undefined };
    case "kanban":
      return { stage: draft.stage };
    case "simple":
      return {};
  }
}

export function changesFrom(item: Item, before: Draft, after: Draft): UpdateItem {
  const converted = after.kind !== before.kind;
  const { count, step, amount, stage } = kindFields(after);
  const previous = kindFields(before);
  const url = after.url.trim() === "" ? null : after.url;
  const changes: UpdateItem = {
    name: after.name !== before.name ? after.name : undefined,
    notes: after.notes !== before.notes ? after.notes : undefined,
    url: url !== item.url ? url : undefined,
    tagId: after.tagId !== before.tagId ? after.tagId : undefined,
    kind: converted ? after.kind : undefined,
    count: converted || count !== previous.count ? count : undefined,
    step: converted || step !== previous.step ? step : undefined,
    amount: converted || amount !== previous.amount ? amount : undefined,
    stage: converted || stage !== previous.stage ? stage : undefined,
  };
  const edited = versionedItemFields.some((field) => changes[field] !== undefined);
  return edited ? { ...changes, version: item.version } : changes;
}

const newItemSchema = createItemSchema.omit({ id: true });

export function newItem(list: ListDetail, draft: Draft) {
  return newItemSchema.safeParse({
    name: draft.name,
    notes: draft.notes === "" ? undefined : draft.notes,
    url: draft.url.trim() === "" ? undefined : draft.url,
    tagId: draft.tagId,
    ...(list.kind === "multi" ? { kind: draft.kind } : {}),
    ...kindFields(draft),
  });
}
