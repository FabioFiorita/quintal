import type { Tag } from "@tastik/contracts";
import type { ListStore } from "@tastik/server/domain";
import { compareText, touchList, type LocalTables, type StoredTag } from "./local-world.ts";

export function byTagName(a: Tag, b: Tag) {
  return compareText(a.name.toLocaleLowerCase(), b.name.toLocaleLowerCase());
}

export function tagOf({ id, name }: StoredTag): Tag {
  return { id, name };
}

export function tagsOf(tables: LocalTables, listId: string) {
  return tables.tags
    .filter((tag) => tag.listId === listId)
    .sort(byTagName)
    .map(tagOf);
}

export function localTagStore(tables: LocalTables, allow: (adding?: "item" | "tag") => void) {
  return {
    tags: async (listId) => tagsOf(tables, listId),
    tagListId: async (tagId) => tables.tags.find((tag) => tag.id === tagId)?.listId,
    async insertTag(listId, tag, updatedAt) {
      allow("tag");
      tables.tags = [...tables.tags, { ...tag, listId }];
      touchList(tables, listId, updatedAt);
    },
    async renameTag(listId, tag, updatedAt) {
      allow();
      tables.tags = tables.tags.map((row) => (row.id === tag.id ? { ...row, ...tag } : row));
      touchList(tables, listId, updatedAt);
    },
    async deleteTag(listId, tagId, updatedAt) {
      allow();
      tables.items = tables.items.map((item) =>
        item.listId === listId && item.tagId === tagId ? { ...item, tagId: null, updatedAt } : item,
      );
      tables.tags = tables.tags.filter((tag) => tag.id !== tagId);
      touchList(tables, listId, updatedAt);
    },
  } satisfies Partial<ListStore>;
}
