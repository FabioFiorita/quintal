import {
  attachmentNameSchema,
  attachmentSchema,
  attachmentTypeSchema,
  hasThumbnail,
} from "@tastik/contracts";
import {
  addAttachment,
  attachmentFile,
  attachmentThumbnail,
  deleteAttachment,
  thumbnailKeyFor,
  type AttachmentsContext,
  type FileStore,
  type ListsContext,
} from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import { checked, parse } from "../../lists/adapters/local-answers.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";

function localFiles(files: Map<string, Blob>): FileStore<Blob> {
  return {
    async put(key, body, type) {
      const file = new Blob([body], { type });
      files.set(key, file);
      return file.size;
    },
    async get(key) {
      const [, body] =
        [...files].find(([fileKey]) => key === fileKey || key === thumbnailKeyFor(fileKey)) ?? [];
      return body && { body, size: body.size };
    },
    async delete(keys) {
      for (const key of keys) files.delete(key);
    },
  };
}

export function localAttachments({
  world,
  storage,
  limits,
  now,
  answer,
  change,
}: LocalSession): Pick<
  TastikClient,
  "addAttachment" | "attachmentFile" | "attachmentThumbnail" | "deleteAttachment"
> {
  const files = localFiles(world.files);

  function attachmentsContext({ accountId }: ListsContext): AttachmentsContext<Blob> {
    return {
      ...storage,
      files,
      thumbnails: {
        thumbnail: () => Promise.reject(new Error("The in-memory client can't resize an image.")),
      },
      hasThumbnail: (attachment) => hasThumbnail(attachment, limits.thumbnailBytes),
      accountId,
      now,
    };
  }

  return {
    async addAttachment(listId, itemId, { id, name, file }) {
      const input = {
        id,
        name: parse(attachmentNameSchema, name),
        type: attachmentTypeSchema.parse(file.type),
        size: file.size,
      };
      return change("addAttachment", listId, "paid", async (context) => {
        const added = await addAttachment(attachmentsContext(context), listId, itemId, input, file);
        return checked(attachmentSchema, added);
      });
    },
    attachmentFile: (listId, itemId, attachmentId, signal) =>
      answer(
        "attachmentFile",
        async (context) => {
          const opened = attachmentsContext(context);
          return (await attachmentFile(opened, listId, itemId, attachmentId)).file.body;
        },
        signal,
      ),
    attachmentThumbnail: (listId, itemId, attachmentId, signal) =>
      answer(
        "attachmentThumbnail",
        async (context) => {
          const opened = attachmentsContext(context);
          const { body } = await attachmentThumbnail(opened, listId, itemId, attachmentId);
          if (!(body instanceof Blob)) throw new Error("The preview isn't a file.");
          return body;
        },
        signal,
      ),
    deleteAttachment: (listId, itemId, attachmentId) =>
      change("deleteAttachment", listId, "paid", (context) =>
        deleteAttachment(attachmentsContext(context), listId, itemId, attachmentId),
      ),
  };
}
