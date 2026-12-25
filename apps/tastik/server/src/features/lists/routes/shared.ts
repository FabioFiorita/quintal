import type { ServerErrorReporting } from "@quintal/integrations/server";
import {
  apiErrorSchema,
  apiErrorWithAiSchema,
  hasThumbnail,
  type ApiErrorCode,
} from "@tastik/contracts";
import { localeFrom } from "@quintal/i18n/locales";
import { z } from "@hono/zod-openapi";
import type { AiContext } from "@quintal/ai/server";
import type { Context, MiddlewareHandler } from "hono";
import { defineMiddleware } from "hono/handler";
import {
  errorAnswers,
  guardedRoutes,
  requireAccount,
  validatedRoutes,
  type AccountVariables,
} from "@quintal/api/server";
import {
  inFreeTrial,
  isSubscribed,
  requireSubscription,
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "@quintal/subscriptions/server";
import {
  contextToChange,
  ListsError,
  type ListChangeAccess,
  type ListLimits,
  type ListsContext,
  type ListStore,
} from "../domain.ts";
import {
  ensureRoom,
  type AttachmentsContext,
  type AttachmentStore,
  type FileStore,
  type StorageContext,
  type StorageRules,
  type Thumbnailer,
} from "../../attachments/domain.ts";
import type { ListRooms } from "../../live/domain.ts";
import type { InvitationEmail, SharingContext, SharingStore } from "../../sharing/domain.ts";

export interface ListsDependencies extends SubscriptionsDependencies {
  lists: ListStore;
  sharing: SharingStore;
  sendInvitation: (email: InvitationEmail) => Promise<void>;
  attachments: AttachmentStore;
  files: FileStore;
  thumbnails: Thumbnailer;
  now: () => string;
  limits: ListLimits & StorageRules & { thumbnailBytes: number };
  rooms: ListRooms;
  liveSecret: string;
  ai: AiContext;
  reporting: ServerErrorReporting;
}

export type AccountEnv<Bindings extends ListsDependencies = ListsDependencies> = {
  Bindings: Bindings;
  Variables: AccountVariables;
};

export type ListsEnv = {
  Bindings: ListsDependencies;
  Variables: AccountVariables & { lists: ListsContext };
};

export const listParams = z.object({ listId: z.string() });
export const itemParams = z.object({ listId: z.string(), itemId: z.string() });
export const tagParams = z.object({ listId: z.string(), tagId: z.string() });
export const attachmentParams = z.object({
  listId: z.string(),
  itemId: z.string(),
  attachmentId: z.string(),
});

export const errors = errorAnswers(apiErrorSchema, {
  400: "The input is invalid, or the item's kind doesn't belong in the list",
  401: "Not signed in",
  402: "The account has no active subscription (subscription_required), or, for someone else's change inside a list, the list's owner has none (owner_subscription_required)",
  403: "Only the list's owner can make this change, or the account's email isn't verified",
  404: "The list, item, tag, attachment, invitation or collaborator doesn't exist for this account",
  409: "A fair-use limit or the storage cap was reached, the id is already used, the starter list was made and deleted, the item changed since the edit began, or the person is already on the list",
  413: "The file is larger than 25 MiB",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export const aiErrors = errorAnswers(apiErrorWithAiSchema, {
  429: "Too many changes in the last minute, or the account used this month's AI requests (ai_limit_reached, with resetsAt)",
  503: "The subscription couldn't be checked, or the model failed (ai_failed); try again",
});

export function declaredSize(contentLength: string | undefined) {
  const size = Number(contentLength);
  if (contentLength === undefined || !Number.isSafeInteger(size) || size < 0) {
    throw new ListsError("invalid_input");
  }
  return size;
}

function storageContext({ attachments, limits, revenueCat }: ListsDependencies): StorageContext {
  return {
    store: attachments,
    rules: limits,
    inFreeTrial: (accountId) => inFreeTrial(revenueCat, accountId),
  };
}

export function accountListsContext(env: ListsDependencies, accountId: string): ListsContext {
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
  env: ListsDependencies,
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

export function attachmentsContext({ env, var: { accountId } }: Context<ListsEnv>) {
  return accountAttachmentsContext(env, accountId);
}

export function sharingContext(context: Context<ListsEnv>): SharingContext {
  const { env, req, var: variables } = context;
  return {
    ...variables.lists,
    sharing: env.sharing,
    locale: localeFrom(req.header("accept-language")),
    sendInvitation: env.sendInvitation,
    rooms: env.rooms,
  };
}

const openLists = defineMiddleware<ListsEnv>(async (context, next) => {
  context.set("lists", accountListsContext(context.env, context.var.accountId));
  await next();
});

export const requireSubscribed = defineMiddleware<ListsEnv>(async (context, next) => {
  await requireSubscription(subscriptionsContext(context.env), context.var.accountId);
  await next();
});

export function requireListChange(access: ListChangeAccess) {
  return defineMiddleware<ListsEnv, "/lists/:listId">(async (context, next) => {
    const { lists } = context.var;
    context.set("lists", await contextToChange(lists, context.req.param("listId"), access));
    await next();
  });
}

export const listGuards = [requireAccount<ListsEnv>(), openLists];

export function accountRoutes<Bindings extends ListsDependencies = ListsDependencies>() {
  return guardedRoutes(validatedRoutes<AccountEnv<Bindings>, ApiErrorCode>(), [requireAccount()]);
}

export function listRoutes(...guards: MiddlewareHandler<ListsEnv>[]) {
  return guardedRoutes(validatedRoutes<ListsEnv, ApiErrorCode>(), [...listGuards, ...guards]);
}
