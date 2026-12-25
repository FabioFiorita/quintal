import type { Item } from "@tastik/contracts";
import type { ItemRecord, ListStore } from "@tastik/server/domain";
import { TastikApiError } from "../../../product.ts";
import { touchList, type LocalTables, type StoredItem } from "./local-world.ts";

export function recordsOf(tables: LocalTables, listId: string): ItemRecord[] {
  return tables.items
    .filter((item) => item.listId === listId)
    .sort((a, b) => a.position - b.position)
    .map(recordOf);
}

export function recordOf({ position: _position, ...record }: StoredItem): ItemRecord {
  return record;
}

function positionFor(tables: LocalTables, listId: string, before: string | null) {
  const positions = tables.items
    .filter((item) => item.listId === listId)
    .sort((a, b) => a.position - b.position);
  const end = (positions.at(-1)?.position ?? 0) + 1;
  const index = positions.findIndex((item) => item.id === before);
  if (index === -1) return end;
  const next = positions[index]?.position ?? end;
  return ((positions[index - 1]?.position ?? next - 1) + next) / 2;
}

export function newRow(item: Item | ItemRecord, position: number): StoredItem {
  return {
    done: null,
    count: null,
    step: null,
    amount: null,
    stage: null,
    ...item,
    position,
  };
}

export function saveRecords(tables: LocalTables, records: readonly ItemRecord[]) {
  const saved = new Map(records.map((record) => [record.id, record]));
  tables.items = tables.items.map((item) => ({ ...item, ...saved.get(item.id) }));
}

export function localItemStore(tables: LocalTables, allow: (adding?: "item" | "tag") => void) {
  function insert(items: readonly Item[], listId: string, before: string | null) {
    for (const item of items) {
      tables.items = [...tables.items, newRow(item, positionFor(tables, listId, before))];
    }
  }

  return {
    countItems: async (listId) => recordsOf(tables, listId).length,
    itemListId: async (itemId) => tables.items.find((item) => item.id === itemId)?.listId,
    itemRecords: async (listId) => recordsOf(tables, listId),
    async insertItem(item, before) {
      allow("item");
      insert([item], item.listId, before);
      touchList(tables, item.listId, item.updatedAt);
    },
    async insertItems(listId, items, updatedAt) {
      insert(items, listId, null);
      touchList(tables, listId, updatedAt);
    },
    async updateItem(record) {
      allow();
      saveRecords(tables, [record]);
      touchList(tables, record.listId, record.updatedAt);
    },
    async moveItem(item, before) {
      allow();
      const position = positionFor(tables, item.listId, before);
      tables.items = tables.items.map((row) =>
        row.id === item.id ? { ...row, ...item, position } : row,
      );
      touchList(tables, item.listId, item.updatedAt);
    },
    async undoAddition(listId, expected, updatedAt) {
      const ids = new Set(expected.map((item) => item.id));
      const unchanged = expected.every((item) => {
        const row = tables.items.find((entry) => entry.id === item.id && entry.listId === listId);
        return (
          row?.version === item.version &&
          row.updatedAt === item.updatedAt &&
          (row.count ?? 1) === (item.count ?? 1) &&
          (row.kind === "kanban" ? row.stage : row.done) === item.state
        );
      });
      const attached = tables.attachments.some(({ itemId }) => ids.has(itemId));
      if (ids.size !== expected.length || !unchanged || attached)
        throw new TastikApiError(409, { error: "item_changed" });
      tables.items = tables.items.filter((item) => !ids.has(item.id));
      touchList(tables, listId, updatedAt);
    },
    async editItems(listId, edits, updatedAt) {
      allow();
      for (const { id, version, tagId, ...changes } of edits) {
        const known = tables.tags.some((tag) => tag.id === tagId && tag.listId === listId);
        const tagged = tagId === undefined ? {} : { tagId: known ? tagId : null };
        tables.items = tables.items.map((item) =>
          item.id === id && item.listId === listId && item.version === version
            ? { ...item, ...changes, ...tagged, version: version + 1 }
            : item,
        );
      }
      touchList(tables, listId, updatedAt);
    },
    async applyItemChanges(listId, { updated, deleted, updatedAt }) {
      allow();
      const gone = new Set(deleted);
      tables.items = tables.items.filter((item) => item.listId !== listId || !gone.has(item.id));
      saveRecords(tables, updated);
      touchList(tables, listId, updatedAt);
    },
    async deleteItem(listId, itemId, updatedAt) {
      allow();
      tables.items = tables.items.filter((item) => item.id !== itemId);
      touchList(tables, listId, updatedAt);
    },
  } satisfies Partial<ListStore>;
}
