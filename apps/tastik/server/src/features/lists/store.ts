import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { attachmentColumns, itemOfAttachment } from "../attachments/store.ts";
import { attachments } from "../attachments/tables.ts";
import { listInvitations, listMembers } from "../sharing/tables.ts";
import {
  accessColumns,
  accessibleBy,
  editorsQuery,
  listColumns,
  listQuery,
  ownerQuery,
} from "./access/store.ts";
import {
  itemCountQuery,
  itemListIdQuery,
  itemsOf,
  itemsQuery,
  itemStore,
  toRecord,
} from "./items/store.ts";
import type { ListStore } from "./model.pure.ts";
import {
  listPreferenceValues,
  preferencesOf,
  preferencesQuery,
  preferenceStore,
} from "./preferences/store.ts";
import { recentLists } from "./recent/store.ts";
import { searchLists } from "./search/store.ts";
import { accountPreferences, items, listPreferences, lists, starterLists, tags } from "./tables.ts";
import { nameKey, tagListIdQuery, tagsQuery, tagStore } from "./tags/store.ts";
import { listWrites, type FreeEdit } from "./writes/store.ts";

export function listStore(binding: D1Database, free?: FreeEdit): ListStore {
  const db = drizzle(binding);
  const writes = listWrites(db, free);
  const { allowed, write, verifyOwner, insertList, updateList } = writes;

  function attachmentsQuery(listId: string) {
    return db
      .select({
        ...attachmentColumns,
        listId: attachments.listId,
        ownerId: attachments.ownerId,
        fileKey: attachments.fileKey,
      })
      .from(attachments)
      .innerJoin(items, itemOfAttachment)
      .where(and(eq(attachments.listId, listId), isNull(attachments.deletedAt)))
      .orderBy(asc(attachments.createdAt), asc(attachments.sequence));
  }

  return {
    ...itemStore(db, writes),
    ...tagStore(db, writes),
    ...preferenceStore(db),
    async forV4Owner(accountId, listId, reducing) {
      const edit = { accountId, listId, reducing };
      await verifyOwner(edit);
      return listStore(binding, edit);
    },
    async lists(accountId) {
      return db
        .select({
          ...listColumns,
          ...accessColumns(db, accountId),
          itemCount: sql<number>`count(${items.id})`,
          doneCount: sql<number>`coalesce(sum(case when ${items.kind} = 'kanban' then ${items.stage} = 'done' else ${items.done} end), 0)`,
        })
        .from(lists)
        .leftJoin(items, eq(items.listId, lists.id))
        .where(accessibleBy(db, accountId))
        .groupBy(lists.sequence)
        .orderBy(desc(lists.createdAt), desc(lists.sequence));
    },
    recentLists: (accountId, limit) => recentLists(db, accountId, limit),
    async list(accountId, listId) {
      const [list] = await listQuery(db, accountId, listId);
      return list;
    },
    async listOwner(accountId, listId) {
      const [row] = await db
        .select({ ownerId: lists.ownerId })
        .from(lists)
        .where(and(eq(lists.id, listId), accessibleBy(db, accountId)));
      return row?.ownerId;
    },
    async listDetail(accountId, listId) {
      const [[list], itemRows, tagRows, attachmentRows, [preferences], [owner], editors] =
        await db.batch([
          listQuery(db, accountId, listId),
          itemsQuery(db, listId),
          tagsQuery(db, listId),
          attachmentsQuery(listId),
          preferencesQuery(db, accountId, listId),
          ownerQuery(db, listId),
          editorsQuery(db, listId),
        ]);
      if (!list) return undefined;
      return {
        list,
        items: itemsOf(itemRows),
        tags: tagRows,
        attachments: attachmentRows,
        preferences: preferencesOf(preferences),
        members: [
          ...(owner ? [{ ...owner, role: "owner" as const }] : []),
          ...editors.map((editor) => ({ ...editor, role: "editor" as const })),
        ],
      };
    },
    async listRecords(accountId, listId) {
      const [[list], rows] = await db.batch([
        listQuery(db, accountId, listId),
        itemsQuery(db, listId),
      ]);
      return list && { list, records: rows.map(toRecord) };
    },
    async itemAddition(accountId, listId, itemId, tagId) {
      const [[list], [owner], [total], tagRows] = await db.batch([
        listQuery(db, accountId, listId),
        itemListIdQuery(db, itemId),
        itemCountQuery(db, listId),
        tagListIdQuery(db, tagId ?? ""),
      ]);
      return (
        list && {
          list,
          itemListId: owner?.listId,
          itemCount: total?.total ?? 0,
          tagListId: tagRows[0]?.listId,
        }
      );
    },
    async countLists(ownerId) {
      const [row] = await db
        .select({ total: count() })
        .from(lists)
        .where(eq(lists.ownerId, ownerId));
      return row?.total ?? 0;
    },
    async listIdTaken(listId) {
      const [row] = await db.select({ id: lists.id }).from(lists).where(eq(lists.id, listId));
      return row !== undefined;
    },
    async starterListId(accountId) {
      const [row] = await db
        .select({ listId: starterLists.listId })
        .from(starterLists)
        .where(eq(starterLists.accountId, accountId));
      return row?.listId;
    },
    async insertStarterList(ownerId, list, records) {
      try {
        await db.batch([
          db
            .insert(starterLists)
            .values({ accountId: ownerId, listId: list.id, createdAt: list.createdAt }),
          db.insert(lists).values({ ...list, ownerId }),
          ...records.map((record, index) =>
            db.insert(items).values({ ...record, position: index + 1 }),
          ),
        ]);
        return "saved";
      } catch (error) {
        const [made] = await db
          .select({ listId: starterLists.listId })
          .from(starterLists)
          .where(eq(starterLists.accountId, ownerId));
        if (made) return "already_made";
        throw error;
      }
    },
    insertList,
    updateList,
    async attachments(listId) {
      return attachmentsQuery(listId);
    },
    async insertListCopy(ownerId, list, copiedTags, records, preferences, files) {
      await db.batch([
        db.insert(lists).values({ ...list, ownerId }),
        ...copiedTags.map((tag) =>
          db.insert(tags).values({ ...tag, listId: list.id, nameKey: nameKey(tag.name) }),
        ),
        ...records.map((record, index) =>
          db.insert(items).values({ ...record, position: index + 1 }),
        ),
        ...(preferences
          ? [db.insert(listPreferences).values(listPreferenceValues(ownerId, list.id, preferences))]
          : []),
        ...files.map((file) => db.insert(attachments).values(file)),
      ]);
    },
    search: (accountId, text, limit) => searchLists(db, accountId, text, limit),
    async deleteList(listId) {
      await write([
        db.delete(listMembers).where(and(eq(listMembers.listId, listId), allowed)),
        db.delete(listInvitations).where(and(eq(listInvitations.listId, listId), allowed)),
        db.delete(tags).where(and(eq(tags.listId, listId), allowed)),
        db.delete(listPreferences).where(and(eq(listPreferences.listId, listId), allowed)),
        db.delete(items).where(and(eq(items.listId, listId), allowed)),
        db.delete(lists).where(and(eq(lists.id, listId), allowed)),
      ]);
    },
    async deleteOwnedBy(ownerId) {
      const owned = db.select({ id: lists.id }).from(lists).where(eq(lists.ownerId, ownerId));
      await db.batch([
        db.delete(listMembers).where(inArray(listMembers.listId, owned)),
        db.delete(listMembers).where(eq(listMembers.accountId, ownerId)),
        db.delete(listInvitations).where(inArray(listInvitations.listId, owned)),
        db.update(items).set({ addedBy: null }).where(eq(items.addedBy, ownerId)),
        db.delete(listPreferences).where(inArray(listPreferences.listId, owned)),
        db.delete(listPreferences).where(eq(listPreferences.accountId, ownerId)),
        db.delete(accountPreferences).where(eq(accountPreferences.accountId, ownerId)),
        db.delete(items).where(inArray(items.listId, owned)),
        db.delete(tags).where(inArray(tags.listId, owned)),
        db.delete(lists).where(eq(lists.ownerId, ownerId)),
      ]);
    },
  };
}
