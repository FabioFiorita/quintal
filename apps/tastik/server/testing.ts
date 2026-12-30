import { bucketInNode, testDatabase, testWorkerBindings } from "@quintal/api/testing";
import { testSecret, testServer, type TestServerOverrides } from "@quintal/server/testing";
import { limits } from "@tastik/contracts";
import { createApp } from "./src/app.ts";
import {
  deleteAccountData,
  retryCustomerDeletions,
} from "./src/features/accounts/delete-account-data.ts";
import { customerDeletionStore } from "./src/features/accounts/store.ts";
import { removeExpiredAccess } from "./src/features/assistants/job.ts";
import { assistantStore } from "./src/features/assistants/store.ts";
import { r2Files } from "./src/features/attachments/files.ts";
import type { FileStore, Thumbnailer } from "./src/features/attachments/domain.ts";
import { removeDeletedFiles } from "./src/features/attachments/job.ts";
import { attachmentStore } from "./src/features/attachments/store.ts";
import { cloudflareThumbnails } from "./src/features/attachments/thumbnails.ts";
import { importStore } from "./src/features/imports/store.ts";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { listStore } from "./src/features/lists/store.ts";
import { localListRooms } from "./src/features/live/local-rooms.ts";
import { invitationEmails } from "./src/features/sharing/email.ts";
import { sharingStore } from "./src/features/sharing/store.ts";
import { tastik } from "./src/product.ts";

export { testSecret };

export const testOrigin = "http://tastik.test";

function withContentLength(init: RequestInit | undefined): RequestInit | undefined {
  if (!(init?.body instanceof Blob)) return init;
  const headers = new Headers(init.headers);
  if (!headers.has("content-length")) headers.set("content-length", String(init.body.size));
  return { ...init, headers };
}

export interface TestStorage {
  readonly files: FileStore;
  readonly thumbnails: Thumbnailer;
  keys(): Promise<string[]>;
  dispose(): Promise<unknown>;
}

async function workerStorage(): Promise<TestStorage> {
  const { env, dispose } = await testWorkerBindings<Env>(import.meta.url);
  return {
    files: r2Files(bucketInNode(env.FILES)),
    thumbnails: cloudflareThumbnails(env.IMAGES),
    keys: async () => (await env.FILES.list()).objects.map(({ key }) => key),
    dispose,
  };
}

type AllowedLimits = ListsDependencies["limits"] & { aiRequestsPerMonth: number };

export async function createTestApp({
  limits: changedLimits,
  now = () => new Date().toISOString(),
  origin = testOrigin,
  storage: openStorage = workerStorage,
  ...overrides
}: TestServerOverrides & {
  storage?: () => Promise<TestStorage>;
  limits?: () => Partial<AllowedLimits> | undefined;
} = {}) {
  const [database, storage] = await Promise.all([
    testDatabase<D1Database>(import.meta.url),
    openStorage(),
  ]);
  const { db } = database;
  const lists = listStore(db);
  const imports = importStore(db);
  const attachments = attachmentStore(db);
  const assistants = assistantStore(db);
  const { files, thumbnails } = storage;
  const live = localListRooms({ store: lists, liveSecret: testSecret, now });
  const allowed = (): AllowedLimits => ({ ...limits, ...changedLimits?.() });
  const server = testServer(tastik, {
    database,
    origin,
    overrides: { ...overrides, now },
    createApp,
    aiRequestsPerMonth: () => allowed().aiRequestsPerMonth,
    dependencies: ({ revenueCat, sendEmail }) => ({
      deleteAccountData: deleteAccountData(lists, revenueCat, customerDeletionStore(db)),
      lists,
      imports,
      sharing: sharingStore(db),
      sendInvitation: invitationEmails(sendEmail, origin),
      attachments,
      thumbnails,
      files,
      rooms: live.rooms,
      liveSecret: testSecret,
      limits: limits as AllowedLimits,
      assistants,
    }),
  });
  return {
    ...server,
    lists,
    imports,
    roomEvents: live.events,
    openLiveSocket: live.open,
    fetch: (input: RequestInfo | URL, init?: RequestInit) =>
      server.fetchWith({ limits: allowed() }, input, withContentLength(init)),
    storedFiles: async () => (await storage.keys()).sort(),
    retryCustomerDeletions: () =>
      retryCustomerDeletions(customerDeletionStore(db), server.services.revenueCat),
    removeDeletedFiles: (options: { perRound?: number } = {}) =>
      removeDeletedFiles({ store: attachments, files, ...options }),
    removeExpiredAccess: () => removeExpiredAccess({ store: assistants, now: server.services.now }),
    storageUsed: (accountId: string) => attachments.storageUsed(accountId),
    async reset() {
      await server.reset();
      await files.delete(await storage.keys());
      live.events.length = 0;
      live.clear();
    },
    async dispose() {
      await Promise.all([server.dispose(), storage.dispose()]);
    },
  };
}
