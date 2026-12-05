import { ListsError } from "../lists/domain.ts";

export interface Attachment {
  id: string;
  itemId: string;
  name: string;
  type: string;
  size: number;
  addedBy: string;
  createdAt: string;
}

export interface AttachmentRecord extends Attachment {
  listId: string;
  ownerId: string;
  fileKey: string;
}

export interface ItemAccess {
  storageOwnerId: string;
  itemFound: boolean;
}

export interface AttachmentStore {
  itemAccess(accountId: string, listId: string, itemId: string): Promise<ItemAccess | undefined>;
  attachment(attachmentId: string): Promise<(AttachmentRecord & { live: boolean }) | undefined>;
  storageUsed(ownerId: string): Promise<number>;
  insert(record: AttachmentRecord, updatedAt: string): Promise<void>;
  markDeleted(record: AttachmentRecord, deletedAt: string): Promise<void>;
  removedAttachments(limit: number): Promise<{ id: string; fileKey: string }[]>;
  fileKeysInUse(fileKeys: string[]): Promise<string[]>;
  forget(attachmentIds: string[]): Promise<void>;
}

export interface StoredFile {
  body: ReadableStream;
  size: number;
}

export const thumbnailType = "image/webp";
export const thumbnailSide = 256;

export interface Thumbnailer {
  thumbnail(image: ReadableStream<Uint8Array>): Promise<ArrayBuffer>;
}

export interface FileStore {
  put(key: string, body: ReadableStream | ArrayBuffer, type: string): Promise<number>;
  get(key: string): Promise<StoredFile | undefined>;
  delete(keys: string[]): Promise<void>;
}

export interface StorageRules {
  attachmentBytes: number;
  storageBytes: number;
  trialStorageBytes: number;
}

export interface StorageContext {
  store: AttachmentStore;
  rules: StorageRules;
  inFreeTrial(accountId: string): Promise<boolean>;
}

export interface AttachmentsContext extends StorageContext {
  files: FileStore;
  thumbnails: Thumbnailer;
  hasThumbnail(attachment: Pick<Attachment, "type" | "size">): boolean;
  accountId: string;
  now(): string;
}

export async function ensureRoom(context: StorageContext, ownerId: string, bytes: number) {
  if (bytes <= 0) return;
  const { rules } = context;
  const after = (await context.store.storageUsed(ownerId)) + bytes;
  if (after > rules.storageBytes) throw new ListsError("storage_limit_exceeded");
  if (after > rules.trialStorageBytes && (await context.inFreeTrial(ownerId))) {
    throw new ListsError("storage_limit_exceeded");
  }
}

async function usableItem(context: AttachmentsContext, listId: string, itemId: string) {
  const access = await context.store.itemAccess(context.accountId, listId, itemId);
  if (!access) throw new ListsError("list_not_found");
  if (!access.itemFound) throw new ListsError("item_not_found");
  return access;
}

async function liveAttachment(
  context: AttachmentsContext,
  listId: string,
  itemId: string,
  attachmentId: string,
) {
  await usableItem(context, listId, itemId);
  const record = await context.store.attachment(attachmentId);
  if (!record?.live || record.listId !== listId || record.itemId !== itemId) {
    throw new ListsError("attachment_not_found");
  }
  return record;
}

export function attachmentOf({
  listId: _listId,
  ownerId: _ownerId,
  fileKey: _fileKey,
  ...attachment
}: AttachmentRecord): Attachment {
  return attachment;
}

export function fileKeyFor(attachmentId: string) {
  return `files/${attachmentId}`;
}

export function thumbnailKeyFor(fileKey: string) {
  return `${fileKey}.thumb`;
}

export async function addAttachment(
  context: AttachmentsContext,
  listId: string,
  itemId: string,
  input: { id: string; name: string; type: string; size: number },
  body: ReadableStream | ArrayBuffer,
): Promise<Attachment> {
  if (input.size > context.rules.attachmentBytes) throw new ListsError("file_too_large");
  const { storageOwnerId } = await usableItem(context, listId, itemId);
  const existing = await context.store.attachment(input.id);
  if (existing) {
    if (existing.live && existing.listId === listId && existing.itemId === itemId) {
      const { live: _live, ...record } = existing;
      return attachmentOf(record);
    }
    throw new ListsError("id_taken");
  }
  await ensureRoom(context, storageOwnerId, input.size);
  const fileKey = fileKeyFor(input.id);
  const size = await context.files.put(fileKey, body, input.type);
  const createdAt = context.now();
  const record: AttachmentRecord = {
    id: input.id,
    itemId,
    listId,
    ownerId: storageOwnerId,
    addedBy: context.accountId,
    name: input.name,
    type: input.type,
    size,
    fileKey,
    createdAt,
  };
  try {
    await context.store.insert(record, createdAt);
  } catch (error) {
    await context.files.delete([fileKey]);
    throw error;
  }
  return attachmentOf(record);
}

export async function ensureUploadFits(
  context: AttachmentsContext,
  listId: string,
  itemId: string,
  size: number,
) {
  if (size > context.rules.attachmentBytes) throw new ListsError("file_too_large");
  const { storageOwnerId } = await usableItem(context, listId, itemId);
  await ensureRoom(context, storageOwnerId, size);
}

export async function attachmentFile(
  context: AttachmentsContext,
  listId: string,
  itemId: string,
  attachmentId: string,
) {
  const record = await liveAttachment(context, listId, itemId, attachmentId);
  const file = await context.files.get(record.fileKey);
  if (!file) throw new ListsError("attachment_not_found");
  return { attachment: attachmentOf(record), file };
}

async function madeThumbnail(context: AttachmentsContext, record: AttachmentRecord) {
  const original = await context.files.get(record.fileKey);
  if (!original) throw new ListsError("attachment_not_found");
  try {
    return await context.thumbnails.thumbnail(original.body);
  } catch (error) {
    console.warn(`No thumbnail for attachment ${record.id}`, error);
    throw new ListsError("attachment_not_found");
  }
}

export async function attachmentThumbnail(
  context: AttachmentsContext,
  listId: string,
  itemId: string,
  attachmentId: string,
): Promise<StoredFile> {
  const record = await liveAttachment(context, listId, itemId, attachmentId);
  if (!context.hasThumbnail(record)) throw new ListsError("attachment_not_found");
  const key = thumbnailKeyFor(record.fileKey);
  const kept = await context.files.get(key);
  if (kept) return kept;
  const bytes = await madeThumbnail(context, record);
  await context.files.put(key, bytes, thumbnailType);
  return { body: new Blob([bytes]).stream(), size: bytes.byteLength };
}

export async function deleteAttachment(
  context: AttachmentsContext,
  listId: string,
  itemId: string,
  attachmentId: string,
) {
  const record = await liveAttachment(context, listId, itemId, attachmentId);
  await context.store.markDeleted(record, context.now());
}
