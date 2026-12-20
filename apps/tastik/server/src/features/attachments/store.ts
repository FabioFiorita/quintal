import { and, eq, exists, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { items, lists } from "../lists/tables.ts";
import { listMembers } from "../sharing/tables.ts";
import type { AttachmentCleanupStore, AttachmentStore } from "./domain.ts";
import { attachments } from "./tables.ts";

export const attachmentColumns = {
  id: attachments.id,
  itemId: attachments.itemId,
  name: attachments.name,
  type: attachments.type,
  size: attachments.size,
  addedBy: attachments.addedBy,
  createdAt: attachments.createdAt,
};

export const itemOfAttachment = and(
  eq(items.id, attachments.itemId),
  eq(items.listId, attachments.listId),
);

export function attachmentStore(binding: D1Database): AttachmentStore & AttachmentCleanupStore {
  const db = drizzle(binding);

  function touchList(listId: string, updatedAt: string) {
    return db.update(lists).set({ updatedAt }).where(eq(lists.id, listId));
  }

  return {
    async itemAccess(accountId, listId, itemId) {
      const [row] = await db
        .select({ storageOwnerId: lists.ownerId, itemId: items.id })
        .from(lists)
        .leftJoin(items, and(eq(items.listId, lists.id), eq(items.id, itemId)))
        .where(
          and(
            eq(lists.id, listId),
            or(
              eq(lists.ownerId, accountId),
              exists(
                db
                  .select({ listId: listMembers.listId })
                  .from(listMembers)
                  .where(
                    and(eq(listMembers.listId, lists.id), eq(listMembers.accountId, accountId)),
                  ),
              ),
            ),
          ),
        );
      return row && { storageOwnerId: row.storageOwnerId, itemFound: row.itemId !== null };
    },
    async attachment(attachmentId) {
      const [row] = await db
        .select({
          ...attachmentColumns,
          listId: attachments.listId,
          ownerId: attachments.ownerId,
          fileKey: attachments.fileKey,
          live: sql<number>`${attachments.deletedAt} is null and ${items.id} is not null`,
        })
        .from(attachments)
        .leftJoin(items, itemOfAttachment)
        .where(eq(attachments.id, attachmentId));
      return row && { ...row, live: Boolean(row.live) };
    },
    async storageUsed(ownerId) {
      const [row] = await db
        .select({ used: sql<number>`coalesce(sum(${attachments.size}), 0)` })
        .from(attachments)
        .innerJoin(items, itemOfAttachment)
        .where(and(eq(attachments.ownerId, ownerId), isNull(attachments.deletedAt)));
      return row?.used ?? 0;
    },
    async insert(record, updatedAt) {
      await db.batch([db.insert(attachments).values(record), touchList(record.listId, updatedAt)]);
    },
    async removedAttachments(limit) {
      return db
        .select({ id: attachments.id, fileKey: attachments.fileKey })
        .from(attachments)
        .leftJoin(items, itemOfAttachment)
        .where(or(isNotNull(attachments.deletedAt), isNull(items.id)))
        .orderBy(attachments.sequence)
        .limit(limit);
    },
    async fileKeysInUse(fileKeys) {
      if (fileKeys.length === 0) return [];
      const rows = await db
        .selectDistinct({ fileKey: attachments.fileKey })
        .from(attachments)
        .innerJoin(items, itemOfAttachment)
        .where(and(inArray(attachments.fileKey, fileKeys), isNull(attachments.deletedAt)));
      return rows.map((row) => row.fileKey);
    },
    async forget(attachmentIds) {
      if (attachmentIds.length === 0) return;
      await db.delete(attachments).where(inArray(attachments.id, attachmentIds));
    },
    async markDeleted(record, deletedAt) {
      await db.batch([
        db.update(attachments).set({ deletedAt }).where(eq(attachments.id, record.id)),
        touchList(record.listId, deletedAt),
      ]);
    },
  };
}
