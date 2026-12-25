import {
  createListSchema,
  listSettingsFor,
  newListDefaults,
  updateListSchema,
  type ListColor,
  type ListDetail,
  type ListIcon,
  type ListKind,
} from "@tastik/contracts";
import { changedFields } from "./changed-fields.ts";

export interface ListDraft {
  readonly name: string;
  readonly kind: ListKind;
  readonly icon: ListIcon;
  readonly color: ListColor;
  readonly hideCheckboxes: boolean;
  readonly showTotal: boolean | null;
}

export function listDraft(list?: ListDetail): ListDraft {
  if (!list) return { name: "", kind: "simple", ...newListDefaults, showTotal: null };
  const { name, kind, icon, color, hideCheckboxes, showTotal } = list;
  const chosen = showTotal || listSettingsFor(kind).showTotal;
  return { name, kind, icon, color, hideCheckboxes, showTotal: chosen ? showTotal : null };
}

export function showsTotal({ kind, showTotal }: Pick<ListDraft, "kind" | "showTotal">) {
  return showTotal ?? listSettingsFor(kind).showsTotalWhenNew;
}

const newListSchema = createListSchema.omit({ id: true });

export function newListFrom({ hideCheckboxes, showTotal, ...list }: ListDraft) {
  const applies = listSettingsFor(list.kind);
  return newListSchema.safeParse({
    ...list,
    hideCheckboxes: applies.hideCheckboxes ? hideCheckboxes : undefined,
    showTotal: applies.showTotal ? (showTotal ?? undefined) : undefined,
  });
}

export function listChangesFrom(original: ListDetail, draft: ListDraft) {
  return updateListSchema
    .transform((fields) => changedFields(original, fields))
    .safeParse({ ...draft, showTotal: showsTotal(draft) });
}
