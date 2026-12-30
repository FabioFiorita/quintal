import { localeFrom } from "@quintal/i18n/locales";
import { inFreeTrial, isSubscribed, subscriptionsContext } from "@quintal/subscriptions/server";
import { hasThumbnail } from "@tastik/contracts";
import type { Context } from "hono";
import {
  ensureRoom,
  type AttachmentsContext,
  type StorageContext,
} from "../features/attachments/domain.ts";
import type { ImportsContext } from "../features/imports/domain.ts";
import type { ListsContext } from "../features/lists/domain.ts";
import type { SharingContext } from "../features/sharing/domain.ts";
import type { AccountEnv, TastikDependencies, TastikEnv } from "./routes.ts";

function storageContext({ attachments, limits, revenueCat }: TastikDependencies): StorageContext {
  return {
    store: attachments,
    rules: limits,
    inFreeTrial: (accountId) => inFreeTrial(revenueCat, accountId),
  };
}

export function accountListsContext(env: TastikDependencies, accountId: string): ListsContext {
  return {
    store: env.lists,
    limits: env.limits,
    accountId,
    now: env.now,
    newId: () => crypto.randomUUID(),
    ensureRoom: (ownerId, bytes) => ensureRoom(storageContext(env), ownerId, bytes),
    isSubscribed: (id) => isSubscribed(subscriptionsContext(env), id),
  };
}

export function accountAttachmentsContext(
  env: TastikDependencies,
  accountId: string,
): AttachmentsContext {
  return {
    ...storageContext(env),
    files: env.files,
    thumbnails: env.thumbnails,
    hasThumbnail: (attachment) => hasThumbnail(attachment, env.limits.thumbnailBytes),
    accountId,
    now: env.now,
  };
}

export function attachmentsContext({ env, var: { accountId } }: Context<TastikEnv>) {
  return accountAttachmentsContext(env, accountId);
}

export function sharingContext(context: Context<TastikEnv>): SharingContext {
  const { env, req, var: variables } = context;
  return {
    ...variables.lists,
    sharing: env.sharing,
    locale: localeFrom(req.header("accept-language")),
    sendInvitation: env.sendInvitation,
    rooms: env.rooms,
  };
}

export function importsContext({
  env: { imports, limits, now },
  var: { accountId },
}: Context<AccountEnv>): ImportsContext {
  return { store: imports, accountId, limits, now, newId: () => crypto.randomUUID() };
}
