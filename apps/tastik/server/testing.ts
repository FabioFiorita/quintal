import { testDatabase, testWorkerBindings } from "@quintal/api/testing";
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

function bucketInNode(bucket: R2Bucket): R2Bucket {
  return new Proxy(bucket, {
    get(target, property) {
      if (property !== "put") {
        const value: unknown = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      }
      return async (key: string, value: unknown, options?: R2PutOptions) =>
        target.put(
          key,
          value instanceof ReadableStream
            ? await new Response(value).arrayBuffer()
            : (value as ArrayBuffer),
          options,
        );
    },
  });
}

function withContentLength(init: RequestInit | undefined): RequestInit | undefined {
  if (!(init?.body instanceof Blob)) return init;
  const headers = new Headers(init.headers);
  if (!headers.has("content-length")) headers.set("content-length", String(init.body.size));
  return { ...init, headers };
}

type AllowedLimits = ListsDependencies["limits"] & { aiRequestsPerMonth: number };

export async function createTestApp({
  limits: changedLimits,
  now = () => new Date().toISOString(),
  ...overrides
}: TestServerOverrides & {
  limits?: () => Partial<AllowedLimits> | undefined;
} = {}) {
  const [database, worker] = await Promise.all([
    testDatabase<D1Database>(import.meta.url),
    testWorkerBindings<Env>(import.meta.url),
  ]);
  const { db } = database;
  const lists = listStore(db);
  const imports = importStore(db);
  const attachments = attachmentStore(db);
  const assistants = assistantStore(db);
  const files = r2Files(bucketInNode(worker.env.FILES));
  const live = localListRooms({ store: lists, liveSecret: testSecret, now });
  const allowed = (): AllowedLimits => ({ ...limits, ...changedLimits?.() });
  const server = testServer(tastik, {
    database,
    origin: testOrigin,
    overrides: { ...overrides, now },
    createApp,
    aiRequestsPerMonth: () => allowed().aiRequestsPerMonth,
    dependencies: ({ revenueCat, sendEmail }) => ({
      deleteAccountData: deleteAccountData(lists, revenueCat, customerDeletionStore(db)),
      lists,
      imports,
      sharing: sharingStore(db),
      sendInvitation: invitationEmails(sendEmail, testOrigin),
      attachments,
      thumbnails: cloudflareThumbnails(worker.env.IMAGES),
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
    async storedFiles() {
      const listed = await worker.env.FILES.list();
      return listed.objects.map((object) => object.key).sort();
    },
    retryCustomerDeletions: () =>
      retryCustomerDeletions(customerDeletionStore(db), server.services.revenueCat),
    removeDeletedFiles: (options: { perRound?: number } = {}) =>
      removeDeletedFiles({ store: attachments, files, ...options }),
    removeExpiredAccess: () => removeExpiredAccess({ store: assistants, now: server.services.now }),
    storageUsed: (accountId: string) => attachments.storageUsed(accountId),
    async reset() {
      await server.reset();
      const stored = await worker.env.FILES.list();
      await worker.env.FILES.delete(stored.objects.map((object) => object.key));
      live.events.length = 0;
      live.clear();
    },
    async dispose() {
      await Promise.all([server.dispose(), worker.dispose()]);
    },
  };
}
