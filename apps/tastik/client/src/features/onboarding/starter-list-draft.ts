import { createStarterListSchema, type CreateStarterList } from "@tastik/contracts";
import type { StarterList } from "./flow.ts";
import type { starterListWords } from "./copy.ts";

type StarterItemFields = Omit<CreateStarterList["items"][number], "name">;

export interface DraftItem extends StarterItemFields {
  readonly key: string;
  readonly name: string;
}

export interface StarterListDraft extends Omit<CreateStarterList, "items"> {
  readonly items: readonly DraftItem[];
  readonly added: number;
}

export function draftFromAnswers(
  list: StarterList,
  words: ReturnType<typeof starterListWords>,
  id: string,
): StarterListDraft {
  return {
    id,
    name: words.names[list.name],
    kind: list.kind,
    icon: list.icon,
    color: list.color,
    items: list.items.map(({ item, ...fields }) => ({
      key: item,
      name: words.items[item],
      ...fields,
    })),
    added: 0,
  };
}

export function draftFromSaved(saved: CreateStarterList): StarterListDraft {
  return {
    ...saved,
    items: saved.items.map((item, index) => ({ key: `saved-${index}`, ...item })),
    added: 0,
  };
}

export function fitsAnswers(saved: CreateStarterList, list: StarterList) {
  return saved.kind === list.kind && saved.icon === list.icon && saved.color === list.color;
}

export function renamed(draft: StarterListDraft, name: string): StarterListDraft {
  return { ...draft, name };
}

export function itemRenamed(draft: StarterListDraft, key: string, name: string): StarterListDraft {
  return {
    ...draft,
    items: draft.items.map((item) => (item.key === key ? { ...item, name } : item)),
  };
}

export function itemRemoved(draft: StarterListDraft, key: string): StarterListDraft {
  return { ...draft, items: draft.items.filter((item) => item.key !== key) };
}

const addedKey = (added: number) => `added-${added}`;

export function itemAdded(draft: StarterListDraft): StarterListDraft {
  const added = draft.added + 1;
  return { ...draft, items: [...draft.items, { key: addedKey(added), name: "" }], added };
}

export function isJustAdded(draft: StarterListDraft, { key, name }: DraftItem) {
  return key === addedKey(draft.added) && name === "";
}

export function draftToSave(draft: StarterListDraft): CreateStarterList | undefined {
  const { items, added: _added, ...list } = draft;
  const kept = {
    ...list,
    name: list.name.trim(),
    items: items
      .map(({ key: _key, name, ...fields }) => ({ ...fields, name: name.trim() }))
      .filter((item) => item.name !== ""),
  };
  return createStarterListSchema.safeParse(kept).success ? kept : undefined;
}
