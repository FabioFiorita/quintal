import type { Attachment } from "@tastik/contracts";
import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import type { NewAttachment, TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { changeCachedList, refreshLists, restoreCachedList } from "./keys.ts";

const viewableImageTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
  "image/bmp",
]);

export function isImage(attachment: Pick<Attachment, "type">) {
  return viewableImageTypes.has(attachment.type);
}

export interface AttachmentBadge {
  readonly count: number;
  readonly image: boolean;
}

export function attachmentsOf(attachments: readonly Attachment[], itemId: string) {
  return attachments.filter((attachment) => attachment.itemId === itemId);
}

export function attachmentBadge(
  attachments: readonly Attachment[],
  itemId: string,
): AttachmentBadge | undefined {
  const own = attachmentsOf(attachments, itemId);
  if (own.length === 0) return undefined;
  return { count: own.length, image: own.some(isImage) };
}

const attachmentChange = { mutationKey: ["tastik", "attachment-change"] } as const;

export interface AddAttachmentVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly attachment: NewAttachment;
}

export function addAttachmentMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...attachmentChange,
    mutationFn: ({ listId, itemId, attachment }: AddAttachmentVariables) =>
      client.addAttachment(listId, itemId, attachment),
    onSuccess: async (added, { listId }, _result, { client: queryClient }) => {
      await changeCachedList(queryClient, listId, (detail) => ({
        ...detail,
        attachments: [
          ...detail.attachments.filter((attachment) => attachment.id !== added.id),
          added,
        ],
      }));
      await refreshLists(queryClient);
    },
  });
}

export function useAddAttachment() {
  return useMutation(addAttachmentMutationOptions(useTastikClient()));
}

export interface DeleteAttachmentVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly attachmentId: string;
}

export function deleteAttachmentMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...attachmentChange,
    mutationFn: ({ listId, itemId, attachmentId }: DeleteAttachmentVariables) =>
      client.deleteAttachment(listId, itemId, attachmentId),
    onMutate: ({ listId, attachmentId }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) => ({
        ...detail,
        attachments: detail.attachments.filter((attachment) => attachment.id !== attachmentId),
      })),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_nothing, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshLists(queryClient),
  });
}

export function useDeleteAttachment() {
  return useMutation(deleteAttachmentMutationOptions(useTastikClient()));
}

export function attachmentFileQueryOptions(
  client: TastikClient,
  listId: string,
  attachment: Pick<Attachment, "id" | "itemId">,
) {
  return queryOptions({
    queryKey: ["tastik", "attachment-file", attachment.id] as const,
    queryFn: ({ signal }) =>
      client.attachmentFile(listId, attachment.itemId, attachment.id, signal),
    staleTime: Infinity,
    gcTime: 5 * 60 * 1000,
  });
}

export function useAttachmentFile(
  listId: string,
  attachment: Pick<Attachment, "id" | "itemId">,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    ...attachmentFileQueryOptions(useTastikClient(), listId, attachment),
    enabled: options.enabled ?? true,
  });
}
