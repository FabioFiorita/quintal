import { thumbnailKeyFor, type AttachmentCleanupStore, type FileStore } from "./domain.ts";

export const removedPerRound = 90;
export const roundsPerRun = 10;

export interface CleanupContext {
  store: AttachmentCleanupStore;
  files: FileStore;
  perRound?: number;
}

export async function removeDeletedFiles(context: CleanupContext) {
  const perRound = context.perRound ?? removedPerRound;
  for (let round = 0; round < roundsPerRun; round += 1) {
    const removed = await context.store.removedAttachments(perRound);
    if (removed.length === 0) return;
    const fileKeys = [...new Set(removed.map((attachment) => attachment.fileKey))];
    const inUse = new Set(await context.store.fileKeysInUse(fileKeys));
    await context.files.delete(
      fileKeys
        .filter((fileKey) => !inUse.has(fileKey))
        .flatMap((fileKey) => [fileKey, thumbnailKeyFor(fileKey)]),
    );
    await context.store.forget(removed.map((attachment) => attachment.id));
    if (removed.length < perRound) return;
  }
}
