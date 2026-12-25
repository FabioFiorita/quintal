import type { CreateList, List, ListDetail, UpdateList } from "./schemas.ts";
import { listSettingsFor, newListDefaults } from "./values.pure.ts";

export function withListChanges<Entry extends object>(list: Entry, changes: UpdateList): Entry {
  const given = Object.entries(changes).filter(([, value]) => value !== undefined);
  return { ...list, ...Object.fromEntries(given) };
}

export function newListRecord({ id, name, kind, ...settings }: CreateList, createdAt: string) {
  const { showsTotalWhenNew } = listSettingsFor(kind);
  const list = { id, name, kind, ...newListDefaults, showTotal: showsTotalWhenNew };
  return { ...withListChanges(list, settings), createdAt, updatedAt: createdAt };
}

export function summaryOf({
  members: _members,
  items: _items,
  attachments: _attachments,
  tags: _tags,
  preferences: _preferences,
  ...summary
}: ListDetail): List {
  return summary;
}
