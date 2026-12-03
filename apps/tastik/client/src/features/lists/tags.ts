import type { CreateTag, ListDetail } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { changeCachedList, itemChange, refreshAfterItemChange, restoreCachedList } from "./keys.ts";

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

export function createTagMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, tag }: CreateTagVariables) => client.createTag(listId, tag),
    onMutate: ({ listId, tag }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        withTags(detail, [...detail.tags, { id: tag.id, name: tag.name.trim() }]),
      ),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_tag, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
  });
}

export function renameTagMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, tagId, name }: RenameTagVariables) =>
      client.renameTag(listId, tagId, { name }),
    onMutate: ({ listId, tagId, name }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        withTags(
          detail,
          detail.tags.map((tag) => (tag.id === tagId ? { ...tag, name: name.trim() } : tag)),
        ),
      ),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_tag, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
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
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_nothing, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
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
