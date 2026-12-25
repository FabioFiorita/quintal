import { requiresSubscription } from "@quintal/subscriptions/client";
import { hasThumbnail, limits, type Attachment } from "@tastik/contracts";
import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import type { NewAttachment, TastikClient } from "../../client.ts";
import { refusal, tastik, TastikOfflineError, useTastikClient } from "../../product.ts";
import { changeCachedList, refreshLists, restoreCachedList } from "./keys.ts";

export function attachmentsOf(attachments: readonly Attachment[], itemId: string) {
  return attachments.filter((attachment) => attachment.itemId === itemId);
}

const attachmentChange = { mutationKey: ["tastik", "attachment-change"] } as const;

export interface AddAttachmentVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly attachment: NewAttachment;
}

function addAttachmentMutationOptions(client: TastikClient) {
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

function useAddAttachment() {
  return useMutation(addAttachmentMutationOptions(useTastikClient()));
}

export interface FileToAttach {
  readonly name: string;
  readonly file: Blob;
}

export type AttachProblemCode =
  | "too_large"
  | "storage_full"
  | "owner_lapsed"
  | "offline"
  | "failed";

export interface AttachProblem {
  readonly name: string;
  readonly code: AttachProblemCode;
}

function attachProblemCode(error: unknown): AttachProblemCode | null {
  if (error instanceof TastikOfflineError) return "offline";
  const code = refusal(error)?.error;
  if (requiresSubscription(error)) return null;
  if (code === "file_too_large") return "too_large";
  if (code === "storage_limit_exceeded") return "storage_full";
  if (code === "owner_subscription_required") return "owner_lapsed";
  return "failed";
}

function attachmentTooLarge(file: Blob) {
  return file.size > limits.attachmentBytes;
}

export function useAttachFiles(listId: string) {
  const addition = useAddAttachment();
  const newId = tastik.useNewId();
  const [adding, setAdding] = useState<readonly { id: string; name: string }[]>([]);
  const [problems, setProblems] = useState<readonly AttachProblem[]>([]);

  async function attachOne(itemId: string, picked: FileToAttach) {
    const name = picked.name.trim() === "" ? "file" : picked.name;
    if (attachmentTooLarge(picked.file)) {
      setProblems((current) => [...current, { name, code: "too_large" }]);
      return true;
    }
    const id = newId();
    setAdding((current) => [...current, { id, name }]);
    const outcome = await addition
      .mutateAsync({ listId, itemId, attachment: { id, name, file: picked.file } })
      .then(
        () => "added" as const,
        (error: unknown) => attachProblemCode(error),
      );
    setAdding((current) => current.filter((entry) => entry.id !== id));
    if (outcome === "added") return true;
    if (outcome !== null) setProblems((current) => [...current, { name, code: outcome }]);
    return false;
  }

  async function attach(itemId: string, files: readonly FileToAttach[]) {
    if (files.length === 0) return [];
    setProblems([]);
    const added = await Promise.all(files.map((file) => attachOne(itemId, file)));
    return files.filter((_, index) => !added[index]);
  }

  return { attach, adding, problems };
}

interface DeleteAttachmentVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly attachmentId: string;
}

function deleteAttachmentMutationOptions(client: TastikClient) {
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

const useDeleteAttachment = tastik.change(deleteAttachmentMutationOptions);

function attachmentFileQueryOptions(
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

export function attachmentThumbnailQueryOptions(
  client: TastikClient,
  listId: string,
  attachment: Pick<Attachment, "id" | "itemId">,
) {
  return queryOptions({
    queryKey: ["tastik", "attachment-thumbnail", attachment.id] as const,
    queryFn: ({ signal }) =>
      client.attachmentThumbnail(listId, attachment.itemId, attachment.id, signal),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
}

export function useAttachmentThumbnail(
  listId: string,
  attachment: Pick<Attachment, "id" | "itemId" | "type" | "size">,
) {
  return useQuery({
    ...attachmentThumbnailQueryOptions(useTastikClient(), listId, attachment),
    enabled: hasThumbnail(attachment),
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

export function useKeptAttachments(listId: string) {
  const client = useTastikClient();
  const queryClient = useQueryClient();
  const removal = useDeleteAttachment();
  const [failure, setFailure] = useState<unknown>(null);

  async function open(attachment: Attachment, show: (file: Blob) => unknown) {
    setFailure(null);
    try {
      await show(await queryClient.query(attachmentFileQueryOptions(client, listId, attachment)));
    } catch (error) {
      setFailure(error);
    }
  }

  async function remove({ itemId, id }: Attachment) {
    setFailure(null);
    await removal.mutateAsync({ listId, itemId, attachmentId: id }).catch(setFailure);
  }

  return { open, remove, failure, forgetFailure: () => setFailure(null) };
}
