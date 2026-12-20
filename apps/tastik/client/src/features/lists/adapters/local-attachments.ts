import {
  attachmentNameSchema,
  attachmentSchema,
  attachmentTypeSchema,
  hasThumbnail,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { checked, fail, parse } from "./local-answers.ts";
import type { LocalSession } from "./local-session.ts";
import {
  attachmentOf,
  findList,
  findRecord,
  liveAttachments,
  ownedLists,
  replaceList,
  type StoredAttachment,
  type StoredList,
} from "./local-world.ts";

export function requireStorage({ world, limits }: LocalSession, ownerId: string, bytes: number) {
  const used = ownedLists(world, ownerId)
    .flatMap(liveAttachments)
    .reduce((total, { size }) => total + size, 0);
  if (bytes > 0 && used + bytes > limits.storageBytes) fail(409, "storage_limit_exceeded");
}

function findAttachment(list: StoredList, itemId: string, attachmentId: string) {
  findRecord(list, itemId);
  return (
    list.attachments.find(
      (attachment) => attachment.id === attachmentId && attachment.itemId === itemId,
    ) ?? fail(404, "attachment_not_found")
  );
}

export function localAttachments(
  session: LocalSession,
): Pick<
  TastikClient,
  "addAttachment" | "attachmentFile" | "attachmentThumbnail" | "deleteAttachment"
> {
  const { world, limits, beginRead, changeList, now } = session;
  return {
    addAttachment: (listId, itemId, input) =>
      changeList("addAttachment", listId, "paid", (me, list) => {
        const name = parse(attachmentNameSchema, input.name);
        const type = attachmentTypeSchema.parse(input.file.type);
        if (input.file.size > limits.attachmentBytes) fail(413, "file_too_large");
        findRecord(list, itemId);
        const existing = world.lists
          .flatMap((entry) => entry.attachments)
          .find((attachment) => attachment.id === input.id);
        if (existing) {
          if (existing.itemId !== itemId) fail(409, "id_taken");
          return checked(attachmentSchema, attachmentOf(existing));
        }
        requireStorage(session, list.owner, input.file.size);
        const createdAt = now();
        const attachment: StoredAttachment = {
          id: input.id,
          itemId,
          name,
          type,
          size: input.file.size,
          addedBy: me.id,
          createdAt,
          fileKey: input.id,
        };
        world.files.set(attachment.fileKey, new Blob([input.file], { type }));
        replaceList(world, {
          ...list,
          updatedAt: createdAt,
          attachments: [...list.attachments, attachment],
        });
        return checked(attachmentSchema, attachmentOf(attachment));
      }),
    async attachmentFile(listId, itemId, attachmentId, signal) {
      const me = await beginRead("attachmentFile", signal);
      const { fileKey } = findAttachment(findList(world, me, listId), itemId, attachmentId);
      return world.files.get(fileKey)!;
    },
    async attachmentThumbnail(listId, itemId, attachmentId, signal) {
      const me = await beginRead("attachmentThumbnail", signal);
      const attachment = findAttachment(findList(world, me, listId), itemId, attachmentId);
      if (!hasThumbnail(attachment)) fail(404, "attachment_not_found");
      return world.files.get(attachment.fileKey)!;
    },
    deleteAttachment: (listId, itemId, attachmentId) =>
      changeList("deleteAttachment", listId, "paid", (_me, list) => {
        const deleted = findAttachment(list, itemId, attachmentId);
        replaceList(world, {
          ...list,
          updatedAt: now(),
          attachments: list.attachments.filter((attachment) => attachment !== deleted),
        });
      }),
  };
}
