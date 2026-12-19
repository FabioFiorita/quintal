import { listWrites, type FreeEdit } from "./writes/store.ts";
import { and, asc, count, desc, eq, exists, gt, inArray, isNull, max, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { user } from "@quintal/auth/server";
import { accentedLetters, searchText } from "@tastik/contracts";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import {
  ListsError,
  itemOf,
  type Item,
  type ItemRecord,
  type ListPreferences,
  type ListStore,
} from "./domain.ts";
import { attachmentColumns, itemOfAttachment } from "../attachments/store.ts";
import { attachments } from "../attachments/tables.ts";
import { listInvitations, listMembers } from "../sharing/tables.ts";
import { accountPreferences, items, listPreferences, lists, starterLists, tags } from "./tables.ts";

type ItemRow = typeof items.$inferSelect;

function toRecord(row: ItemRow): ItemRecord {
  const { sequence: _sequence, position: _position, ...record } = row;
  return record;
}

function ownKindValues(item: Item) {
  const base = {
    name: item.name,
    notes: item.notes,
    url: item.url,
    tagId: item.tagId,
    version: item.version,
    updatedAt: item.updatedAt,
  };
  switch (item.kind) {
    case "simple":
      return { ...base, done: item.done };
    case "stepper":
      return { ...base, done: item.done, count: item.count, step: item.step };
    case "calculator":
      return { ...base, done: item.done, amount: item.amount };
    case "kanban":
      return { ...base, stage: item.stage };
  }
}

const listColumns = {
  id: lists.id,
  name: lists.name,
  kind: lists.kind,
  icon: lists.icon,
  color: lists.color,
  hideCheckboxes: lists.hideCheckboxes,
  showTotal: lists.showTotal,
  createdAt: lists.createdAt,
  updatedAt: lists.updatedAt,
};

export function nameKey(name: string) {
  return name.toLocaleLowerCase();
}

const foldedLetters = Object.entries(accentedLetters).flatMap(([plain, accented]) =>
  Array.from(accented + accented.toUpperCase(), (letter) => `, '${letter}', '${plain}')`),
);
const foldStart = sql.raw("replace(".repeat(foldedLetters.length));
const foldEnd = sql.raw(foldedLetters.join(""));

function searchTextOf(column: SQLiteColumn) {
  return sql`${foldStart}lower(${column})${foldEnd}`;
}

export function listPreferenceValues(
  accountId: string,
  listId: string,
  preferences: ListPreferences,
) {
  return {
    accountId,
    listId,
    showCompleted: preferences.showCompleted,
    itemSort: preferences.itemSort.by,
    itemSortAscending: preferences.itemSort.ascending,
  };
}

export function listStore(binding: D1Database, free?: FreeEdit): ListStore {
  const db = drizzle(binding);

  const { allowed, write, verifyOwner, insertList, updateList, add } = listWrites(db, free);

  function accessibleBy(accountId: string) {
    return or(
      eq(lists.ownerId, accountId),
      exists(
        db
          .select({ listId: listMembers.listId })
          .from(listMembers)
          .where(and(eq(listMembers.listId, lists.id), eq(listMembers.accountId, accountId))),
      ),
    );
  }

  function accessColumns(accountId: string) {
    return {
      role: sql<
        "owner" | "editor"
      >`case when ${lists.ownerId} = ${accountId} then 'owner' else 'editor' end`,
      shared: sql<boolean>`(${exists(
        db
          .select({ listId: listMembers.listId })
          .from(listMembers)
          .where(eq(listMembers.listId, lists.id)),
      )} or ${exists(
        db
          .select({ listId: listInvitations.listId })
          .from(listInvitations)
          .where(eq(listInvitations.listId, lists.id)),
      )})`.mapWith(Boolean),
    };
  }

  function touchList(listId: string, updatedAt: string) {
    return db
      .update(lists)
      .set({ updatedAt })
      .where(and(eq(lists.id, listId), allowed));
  }

  function listQuery(accountId: string, listId: string) {
    return db
      .select({ ...listColumns, ...accessColumns(accountId) })
      .from(lists)
      .where(and(eq(lists.id, listId), accessibleBy(accountId)));
  }

  function itemsQuery(listId: string) {
    return db
      .select()
      .from(items)
      .where(eq(items.listId, listId))
      .orderBy(asc(items.position), asc(items.sequence));
  }

  function itemCountQuery(listId: string) {
    return db.select({ total: count() }).from(items).where(eq(items.listId, listId));
  }

  function itemListIdQuery(itemId: string) {
    return db.select({ listId: items.listId }).from(items).where(eq(items.id, itemId));
  }

  function tagListIdQuery(tagId: string) {
    return db.select({ listId: tags.listId }).from(tags).where(eq(tags.id, tagId));
  }

  function itemsOf(rows: ItemRow[]) {
    return rows.map((row) => itemOf(toRecord(row)));
  }

  function tagsQuery(listId: string) {
    return db
      .select({ id: tags.id, name: tags.name })
      .from(tags)
      .where(eq(tags.listId, listId))
      .orderBy(asc(tags.nameKey), asc(tags.sequence));
  }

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

  function preferencesQuery(accountId: string, listId: string) {
    return db
      .select()
      .from(listPreferences)
      .where(and(eq(listPreferences.accountId, accountId), eq(listPreferences.listId, listId)));
  }

  function preferencesOf(row: typeof listPreferences.$inferSelect | undefined) {
    return (
      row && {
        showCompleted: row.showCompleted,
        itemSort: { by: row.itemSort, ascending: row.itemSortAscending },
      }
    );
  }

  const person = { id: user.id, name: user.name, email: user.email };

  function ownerQuery(listId: string) {
    return db
      .select(person)
      .from(lists)
      .innerJoin(user, eq(user.id, lists.ownerId))
      .where(eq(lists.id, listId));
  }

  function editorsQuery(listId: string) {
    return db
      .select(person)
      .from(listMembers)
      .innerJoin(user, eq(user.id, listMembers.accountId))
      .where(eq(listMembers.listId, listId))
      .orderBy(asc(listMembers.joinedAt), asc(user.email));
  }

  function endOf(listId: string) {
    return sql<number>`(select coalesce(max(${items.position}), 0) + 1 from ${items} where ${items.listId} = ${listId})`;
  }

  async function position(listId: string, before: string) {
    const [last] = await db
      .select({ position: max(items.position) })
      .from(items)
      .where(eq(items.listId, listId));
    const ordered = await db
      .select({ id: items.id, position: items.position })
      .from(items)
      .where(eq(items.listId, listId))
      .orderBy(asc(items.position), asc(items.sequence));
    const index = ordered.findIndex((entry) => entry.id === before);
    const next = ordered[index]?.position ?? (last?.position ?? 0) + 1;
    const previous = ordered[index - 1]?.position ?? next - 1;
    return (previous + next) / 2;
  }

  return {
    async forV4Owner(accountId, listId, reducing) {
      const edit = { accountId, listId, reducing };
      await verifyOwner(edit);
      return listStore(binding, edit);
    },
    async lists(accountId) {
      return db
        .select({
          ...listColumns,
          ...accessColumns(accountId),
          itemCount: sql<number>`count(${items.id})`,
          doneCount: sql<number>`coalesce(sum(case when ${items.kind} = 'kanban' then ${items.stage} = 'done' else ${items.done} end), 0)`,
        })
        .from(lists)
        .leftJoin(items, eq(items.listId, lists.id))
        .where(accessibleBy(accountId))
        .groupBy(lists.sequence)
        .orderBy(desc(lists.createdAt), desc(lists.sequence));
    },
    async recentLists(accountId, limit) {
      const newestFirst = [desc(lists.updatedAt), desc(lists.sequence)];
      const recent = db
        .select({ id: lists.id })
        .from(lists)
        .where(accessibleBy(accountId))
        .orderBy(...newestFirst)
        .limit(limit);
      const [listRows, itemRows, preferenceRows] = await db.batch([
        db
          .select({ ...listColumns, ownerId: lists.ownerId })
          .from(lists)
          .where(accessibleBy(accountId))
          .orderBy(...newestFirst)
          .limit(limit),
        db
          .select()
          .from(items)
          .where(inArray(items.listId, recent))
          .orderBy(asc(items.position), asc(items.sequence)),
        db.select().from(listPreferences).where(eq(listPreferences.accountId, accountId)),
      ]);
      const itemsByList = Map.groupBy(itemRows, (row) => row.listId);
      return listRows.map(({ ownerId, ...list }) => ({
        list,
        ownerId,
        items: itemsOf(itemsByList.get(list.id) ?? []),
        preferences: preferencesOf(preferenceRows.find((row) => row.listId === list.id)),
      }));
    },
    async list(accountId, listId) {
      const [list] = await listQuery(accountId, listId);
      return list;
    },
    async listOwner(accountId, listId) {
      const [row] = await db
        .select({ ownerId: lists.ownerId })
        .from(lists)
        .where(and(eq(lists.id, listId), accessibleBy(accountId)));
      return row?.ownerId;
    },
    async listDetail(accountId, listId) {
      const [[list], itemRows, tagRows, attachmentRows, [preferences], [owner], editors] =
        await db.batch([
          listQuery(accountId, listId),
          itemsQuery(listId),
          tagsQuery(listId),
          attachmentsQuery(listId),
          preferencesQuery(accountId, listId),
          ownerQuery(listId),
          editorsQuery(listId),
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
      const [[list], rows] = await db.batch([listQuery(accountId, listId), itemsQuery(listId)]);
      return list && { list, records: rows.map(toRecord) };
    },
    async itemAddition(accountId, listId, itemId, tagId) {
      const [[list], [owner], [total], tagRows] = await db.batch([
        listQuery(accountId, listId),
        itemListIdQuery(itemId),
        itemCountQuery(listId),
        tagListIdQuery(tagId ?? ""),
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
    async countItems(listId) {
      const [row] = await itemCountQuery(listId);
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
    async itemListId(itemId) {
      const [row] = await itemListIdQuery(itemId);
      return row?.listId;
    },
    insertList,
    updateList,
    async itemRecords(listId) {
      return (await itemsQuery(listId)).map(toRecord);
    },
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
    async listPreferences(accountId, listId) {
      const [row] = await preferencesQuery(accountId, listId);
      return preferencesOf(row);
    },
    async saveListPreferences(accountId, listId, preferences) {
      const values = listPreferenceValues(accountId, listId, preferences);
      await db
        .insert(listPreferences)
        .values(values)
        .onConflictDoUpdate({
          target: [listPreferences.accountId, listPreferences.listId],
          set: values,
        });
    },
    async accountPreferences(accountId) {
      const [row] = await db
        .select()
        .from(accountPreferences)
        .where(eq(accountPreferences.accountId, accountId));
      return (
        row && {
          listSort: { by: row.listSort, ascending: row.listSortAscending },
          lastListId: row.lastListId,
        }
      );
    },
    async saveAccountPreferences(accountId, preferences) {
      const values = {
        accountId,
        listSort: preferences.listSort.by,
        listSortAscending: preferences.listSort.ascending,
        lastListId: preferences.lastListId,
      };
      await db
        .insert(accountPreferences)
        .values(values)
        .onConflictDoUpdate({ target: accountPreferences.accountId, set: values });
    },
    async tags(listId) {
      return tagsQuery(listId);
    },
    async tagListId(tagId) {
      const [row] = await tagListIdQuery(tagId);
      return row?.listId;
    },
    async insertTag(listId, tag, updatedAt) {
      const row = { ...tag, listId, nameKey: nameKey(tag.name) };
      await add(tags, row, listId, updatedAt);
    },
    async renameTag(listId, tag, updatedAt) {
      await write([
        db
          .update(tags)
          .set({ name: tag.name, nameKey: nameKey(tag.name) })
          .where(and(eq(tags.id, tag.id), allowed)),
        touchList(listId, updatedAt),
      ]);
    },
    async deleteTag(listId, tagId, updatedAt) {
      await write([
        db
          .update(items)
          .set({ tagId: null, updatedAt })
          .where(and(eq(items.listId, listId), eq(items.tagId, tagId), allowed)),
        db.delete(tags).where(and(eq(tags.id, tagId), allowed)),
        touchList(listId, updatedAt),
      ]);
    },
    async search(accountId, text, limit) {
      const needle = searchText(text);
      const contains = (column: SQLiteColumn) =>
        gt(sql`instr(${searchTextOf(column)}, ${needle})`, 0);
      const reference = {
        id: lists.id,
        name: lists.name,
        kind: lists.kind,
        icon: lists.icon,
        color: lists.color,
      };
      const [listRows, tagRows, itemRows] = await Promise.all([
        db
          .select(reference)
          .from(lists)
          .where(and(accessibleBy(accountId), contains(lists.name)))
          .orderBy(asc(lists.name))
          .limit(limit),
        db
          .select({ list: reference, tag: { id: tags.id, name: tags.name } })
          .from(tags)
          .innerJoin(lists, eq(lists.id, tags.listId))
          .where(and(accessibleBy(accountId), contains(tags.name)))
          .orderBy(asc(tags.nameKey))
          .limit(limit),
        db
          .select({ list: reference, row: items })
          .from(items)
          .innerJoin(lists, eq(lists.id, items.listId))
          .where(and(accessibleBy(accountId), or(contains(items.name), contains(items.notes))))
          .orderBy(desc(items.updatedAt), asc(items.sequence))
          .limit(limit),
      ]);
      return {
        lists: listRows,
        tags: tagRows,
        items: itemRows.map(({ list, row }) => ({ list, record: toRecord(row) })),
      };
    },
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
    async insertItem(item, before) {
      const at = before === null ? endOf(item.listId) : await position(item.listId, before);
      const row = {
        ...ownKindValues(item),
        id: item.id,
        listId: item.listId,
        kind: item.kind,
        addedBy: item.addedBy,
        position: at,
        createdAt: item.createdAt,
      };
      await add(items, row, item.listId, item.updatedAt);
    },
    async insertItems(listId, added, updatedAt) {
      await db.batch([
        touchList(listId, updatedAt),
        ...added.map((item) =>
          db.insert(items).values({
            ...ownKindValues(item),
            id: item.id,
            listId,
            kind: item.kind,
            addedBy: item.addedBy,
            position: endOf(listId),
            createdAt: item.createdAt,
          }),
        ),
      ]);
    },
    async updateItem({ id, ...record }) {
      await write([
        db
          .update(items)
          .set(record)
          .where(and(eq(items.id, id), allowed)),
        touchList(record.listId, record.updatedAt),
      ]);
    },
    async moveItem(item, before) {
      const at = before === null ? endOf(item.listId) : await position(item.listId, before);
      await write([
        db
          .update(items)
          .set({ ...ownKindValues(item), position: at })
          .where(and(eq(items.id, item.id), allowed)),
        touchList(item.listId, item.updatedAt),
      ]);
    },
    async undoAddition(listId, expected, updatedAt) {
      const batch = JSON.stringify(expected);
      const unchanged = sql`(select count(distinct i.id) from json_each(${batch}) e
        join items i on i.id = json_extract(e.value, '$.id')
        where i.list_id = ${listId} and i.version = json_extract(e.value, '$.version')
        and i.updated_at = json_extract(e.value, '$.updatedAt')
        and (case when i.kind = 'kanban' then i.stage else i.done end) = json_extract(e.value, '$.state')
        and i.count is json_extract(e.value, '$.count')
        and not exists (select 1 from attachments a where a.item_id = i.id)) = ${expected.length}`;
      const [removed] = await db.batch([
        db
          .delete(items)
          .where(
            and(
              eq(items.listId, listId),
              inArray(
                items.id,
                expected.map((item) => item.id),
              ),
              allowed,
              unchanged,
            ),
          )
          .returning({ id: items.id }),
        db
          .update(lists)
          .set({ updatedAt })
          .where(and(eq(lists.id, listId), sql`changes() > 0`)),
      ]);
      if (removed.length !== expected.length) throw new ListsError("item_changed");
    },
    async applyItemChanges(listId, { updated, deleted, updatedAt }) {
      const removed = sql`${items.id} in (select value from json_each(${JSON.stringify(deleted)}))`;
      await write([
        touchList(listId, updatedAt),
        db.delete(items).where(and(eq(items.listId, listId), removed, allowed)),
        ...updated.map(({ id, ...record }) =>
          db
            .update(items)
            .set(record)
            .where(and(eq(items.id, id), allowed)),
        ),
      ]);
    },
    async deleteItem(listId, itemId, updatedAt) {
      await write([
        db.delete(items).where(and(eq(items.listId, listId), eq(items.id, itemId), allowed)),
        touchList(listId, updatedAt),
      ]);
    },
  };
}
