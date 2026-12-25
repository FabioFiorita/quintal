import type { CreateTag, ListDetail, Tag } from "@tastik/contracts";
import { mutationOptions, type QueryClient, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { showsItsOwnFailure } from "./change-failure.ts";
import {
  type CachedListChange,
  changeCachedList,
  isLastChangeTo,
  itemChange,
  settleListChange,
  undoListChange,
} from "./keys.ts";

export interface CreateTagVariables {
  readonly listId: string;
  readonly tag: CreateTag;
}

export interface RenameTagVariables {
  readonly listId: string;
  readonly tagId: string;
  readonly name: string;
}

export interface DeleteTagVariables {
  readonly listId: string;
  readonly tagId: string;
}

function withTags(detail: ListDetail, tags: ListDetail["tags"]): ListDetail {
  return { ...detail, tags };
}

function withSavedTag(detail: ListDetail, saved: Tag): ListDetail {
  const known = detail.tags.some((tag) => tag.id === saved.id);
  return withTags(
    detail,
    known ? detail.tags.map((tag) => (tag.id === saved.id ? saved : tag)) : [...detail.tags, saved],
  );
}

function settleTag(
  queryClient: QueryClient,
  listId: string,
  before: CachedListChange | undefined,
  saved: Tag,
) {
  if (isLastChangeTo(queryClient, listId)) {
    settleListChange(queryClient, listId, before, (detail) => withSavedTag(detail, saved));
  }
}

function createTagMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    ...showsItsOwnFailure,
    mutationFn: ({ listId, tag }: CreateTagVariables) => client.createTag(listId, tag),
    onMutate: ({ listId, tag }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        withTags(detail, [...detail.tags, { id: tag.id, name: tag.name.trim() }]),
      ),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (saved, { listId }, before, { client: queryClient }) =>
      settleTag(queryClient, listId, before, saved),
  });
}

export function renameTagMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    ...showsItsOwnFailure,
    mutationFn: ({ listId, tagId, name }: RenameTagVariables) =>
      client.renameTag(listId, tagId, { name }),
    onMutate: ({ listId, tagId, name }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        withTags(
          detail,
          detail.tags.map((tag) => (tag.id === tagId ? { ...tag, name: name.trim() } : tag)),
        ),
      ),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (saved, { listId }, before, { client: queryClient }) =>
      settleTag(queryClient, listId, before, saved),
  });
}

export function deleteTagMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, tagId }: DeleteTagVariables) => client.deleteTag(listId, tagId),
    onMutate: ({ listId, tagId }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) => ({
        ...withTags(
          detail,
          detail.tags.filter((tag) => tag.id !== tagId),
        ),
        items: detail.items.map((item) => (item.tagId === tagId ? { ...item, tagId: null } : item)),
      })),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
  });
}

export function useCreateTag() {
  return useMutation(createTagMutationOptions(useTastikClient()));
}

export function useRenameTag() {
  return useMutation(renameTagMutationOptions(useTastikClient()));
}

export function useDeleteTag() {
  return useMutation(deleteTagMutationOptions(useTastikClient()));
}
