import { isV4FreeKind, v4InitialLists } from "@tastik/contracts";
import type { ImportStore } from "@tastik/server/domain";
import { newRow } from "../../lists/adapters/local-item-store.ts";
import type { LocalTables } from "../../lists/adapters/local-world.ts";

export function localImportStore(tables: LocalTables): ImportStore {
  function activate(accountId: string, listIds: readonly string[]) {
    tables.v4ActiveLists = [
      ...tables.v4ActiveLists.filter((row) => row.accountId !== accountId),
      ...listIds.map((listId) => ({ accountId, listId })),
    ];
  }

  return {
    receipt: async (accountId) => tables.v4Imports.get(accountId),
    activeLists: async (accountId) =>
      tables.v4ActiveLists.filter((row) => row.accountId === accountId).map((row) => row.listId),
    async setActiveLists(accountId, listIds) {
      const valid = listIds.every((listId) =>
        tables.lists.some(
          (list) => list.id === listId && list.ownerId === accountId && isV4FreeKind(list.kind),
        ),
      );
      if (valid) activate(accountId, listIds);
      return valid;
    },
    countLists: async (ownerId) => tables.lists.filter((list) => list.ownerId === ownerId).length,
    async saveImport(accountId, receipt, imported) {
      if (tables.v4Imports.has(accountId)) return "already_imported";
      tables.v4Imports.set(accountId, receipt);
      for (const { list, preferences, tags, records } of imported) {
        const listId = list.id;
        tables.lists = [...tables.lists, { ...list, ownerId: accountId }];
        tables.listPreferences = [...tables.listPreferences, { accountId, listId, preferences }];
        tables.tags = [...tables.tags, ...tags.map((tag) => ({ ...tag, listId }))];
        tables.items = [
          ...tables.items,
          ...records.map((record, index) => newRow(record, index + 1)),
        ];
      }
      const lists = imported.map(({ list: { id, kind }, archived = false }) => ({
        id,
        kind,
        archived,
      }));
      activate(accountId, v4InitialLists(lists));
      return "saved";
    },
  };
}
