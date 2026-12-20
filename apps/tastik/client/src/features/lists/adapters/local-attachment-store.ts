import type { AttachmentStore } from "@tastik/server/domain";
import { canOpen, isLive, touchList, type LocalTables } from "./local-world.ts";

export function localAttachmentStore(tables: LocalTables): AttachmentStore {
  return {
    async itemAccess(accountId, listId, itemId) {
      const list = tables.lists.find(({ id }) => id === listId);
      if (!list || !canOpen(tables, list, accountId)) return undefined;
      const itemFound = tables.items.some((item) => item.id === itemId && item.listId === listId);
      return { storageOwnerId: list.ownerId, itemFound };
    },
    async attachment(attachmentId) {
      const found = tables.attachments.find(({ id }) => id === attachmentId);
      if (!found) return undefined;
      const { deletedAt: _deletedAt, ...record } = found;
      return { ...record, live: isLive(tables, found) };
    },
    storageUsed: async (ownerId) =>
      tables.attachments
        .filter((attachment) => attachment.ownerId === ownerId && isLive(tables, attachment))
        .reduce((total, { size }) => total + size, 0),
    async insert(record, updatedAt) {
      tables.attachments = [...tables.attachments, { ...record, deletedAt: null }];
      touchList(tables, record.listId, updatedAt);
    },
    async markDeleted(record, deletedAt) {
      tables.attachments = tables.attachments.map((attachment) =>
        attachment.id === record.id ? { ...attachment, deletedAt } : attachment,
      );
      touchList(tables, record.listId, deletedAt);
    },
  };
}
