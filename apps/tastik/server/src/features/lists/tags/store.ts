import { and, asc, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { ListStore } from "../model.pure.ts";
import { items, tags } from "../tables.ts";
import type { ListWrites } from "../writes/store.ts";

export function nameKey(name: string) {
  return name.toLocaleLowerCase();
}

export function tagListIdQuery(db: DrizzleD1Database, tagId: string) {
  return db.select({ listId: tags.listId }).from(tags).where(eq(tags.id, tagId));
}

export function tagsQuery(db: DrizzleD1Database, listId: string) {
  return db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(eq(tags.listId, listId))
    .orderBy(asc(tags.nameKey), asc(tags.sequence));
}

export function tagStore(
  db: DrizzleD1Database,
  { allowed, write, touchList, add }: Pick<ListWrites, "allowed" | "write" | "touchList" | "add">,
) {
  return {
    async tags(listId) {
      return tagsQuery(db, listId);
    },
    async tagListId(tagId) {
      const [row] = await tagListIdQuery(db, tagId);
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
  } satisfies Partial<ListStore>;
}
