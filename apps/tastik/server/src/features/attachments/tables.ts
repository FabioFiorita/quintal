import { and, eq } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { items } from "../lists/tables.ts";

export const attachments = sqliteTable(
  "attachments",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    listId: text("list_id").notNull(),
    itemId: text("item_id").notNull(),
    ownerId: text("owner_id").notNull(),
    addedBy: text("added_by").notNull(),
    name: text().notNull(),
    type: text().notNull(),
    size: integer().notNull(),
    fileKey: text("file_key").notNull(),
    createdAt: text("created_at").notNull(),
    deletedAt: text("deleted_at"),
  },
  (table) => [
    index("attachments_list").on(table.listId, table.createdAt, table.sequence),
    index("attachments_owner").on(table.ownerId),
    index("attachments_file").on(table.fileKey),
  ],
);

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
