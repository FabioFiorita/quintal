import { productWorker } from "@quintal/server/worker";
import { limits, liveSocket } from "@tastik/contracts";
import { createApp } from "./app.ts";
import {
  deleteAccountData,
  retryCustomerDeletions,
} from "./features/accounts/delete-account-data.ts";
import { customerDeletionStore } from "./features/accounts/store.ts";
import { removeExpiredAccess } from "./features/assistants/job.ts";
import { assistantStore } from "./features/assistants/store.ts";
import { r2Files } from "./features/attachments/files.ts";
import { removeDeletedFiles } from "./features/attachments/job.ts";
import { attachmentStore } from "./features/attachments/store.ts";
import { cloudflareThumbnails } from "./features/attachments/thumbnails.ts";
import { importStore } from "./features/imports/store.ts";
import { listStore } from "./features/lists/store.ts";
import { durableListRooms } from "./features/live/room.ts";
import { openLiveSocket } from "./features/live/socket.ts";
import { invitationEmails } from "./features/sharing/email.ts";
import { sharingStore } from "./features/sharing/store.ts";
import { tastik } from "./product.ts";

export { ListRoom } from "./features/live/room.ts";

const worker = productWorker(tastik, {
  app: createApp(),
  dependencies(env: Env, { revenueCat, sendEmail, waitUntil }) {
    const lists = listStore(env.DB);
    return {
      deleteAccountData: deleteAccountData(lists, revenueCat, customerDeletionStore(env.DB)),
      lists,
      imports: importStore(env.DB),
      sharing: sharingStore(env.DB),
      sendInvitation: invitationEmails(sendEmail, env.ORIGIN),
      attachments: attachmentStore(env.DB),
      thumbnails: cloudflareThumbnails(env.IMAGES),
      files: r2Files(env.FILES),
      rooms: durableListRooms(env.LIST_ROOMS, waitUntil),
      liveSecret: env.BETTER_AUTH_SECRET,
      limits,
      assistants: assistantStore(env.DB),
    };
  },
  jobs: (env, { revenueCat, now }) => [
    {
      name: "customer-deletions",
      run: () => retryCustomerDeletions(customerDeletionStore(env.DB), revenueCat),
    },
    {
      name: "deleted-files",
      run: () => removeDeletedFiles({ store: attachmentStore(env.DB), files: r2Files(env.FILES) }),
    },
    {
      name: "expired-access",
      run: () => removeExpiredAccess({ store: assistantStore(env.DB), now }),
    },
  ],
});

export default {
  ...worker,
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/") return Response.redirect(`${env.ORIGIN}/app/`, 302);
    if (pathname === liveSocket.path) {
      return openLiveSocket(request, {
        store: listStore(env.DB),
        liveSecret: env.BETTER_AUTH_SECRET,
        now: () => new Date().toISOString(),
        rooms: durableListRooms(env.LIST_ROOMS, (work) => ctx.waitUntil(work)),
      });
    }
    return worker.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
