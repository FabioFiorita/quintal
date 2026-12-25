import type { Tag } from "@tastik/contracts";
import { accessibleList } from "../access/domain.ts";
import { ListsError, type ListsContext } from "../model.pure.ts";

export async function requireTag(
  context: ListsContext,
  listId: string,
  tagId: string | null | undefined,
) {
  if (tagId === undefined || tagId === null) return;
  if ((await context.store.tagListId(tagId)) !== listId) throw new ListsError("tag_not_found");
}

export function sameName(a: string, b: string) {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

export function tagIdNamed(tags: readonly Tag[]) {
  return (name: string) => tags.find((tag) => sameName(tag.name, name))?.id;
}

export async function createTag(
  context: ListsContext,
  listId: string,
  input: { id: string; name: string },
): Promise<Tag> {
  await accessibleList(context, listId);
  const tags = await context.store.tags(listId);
  const replayed = tags.find((tag) => tag.id === input.id);
  if (replayed) return replayed;
  if ((await context.store.tagListId(input.id)) !== undefined) throw new ListsError("id_taken");
  if (tags.some((tag) => sameName(tag.name, input.name))) throw new ListsError("tag_name_taken");
  if (tags.length >= context.limits.tagsPerList) throw new ListsError("tag_limit_reached");
  const tag = { id: input.id, name: input.name };
  await context.store.insertTag(listId, tag, context.now());
  return tag;
}

export async function renameTag(
  context: ListsContext,
  listId: string,
  tagId: string,
  input: { name: string },
): Promise<Tag> {
  await accessibleList(context, listId);
  const tags = await context.store.tags(listId);
  if (!tags.some((tag) => tag.id === tagId)) throw new ListsError("tag_not_found");
  if (tags.some((tag) => tag.id !== tagId && sameName(tag.name, input.name))) {
    throw new ListsError("tag_name_taken");
  }
  const tag = { id: tagId, name: input.name };
  await context.store.renameTag(listId, tag, context.now());
  return tag;
}

export async function deleteTag(context: ListsContext, listId: string, tagId: string) {
  await accessibleList(context, listId);
  await requireTag(context, listId, tagId);
  await context.store.deleteTag(listId, tagId, context.now());
}
