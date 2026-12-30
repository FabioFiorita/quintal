import type { ServerErrorReporting } from "@quintal/integrations/server";
import { apiErrorSchema, apiErrorWithAiSchema, type ApiErrorCode } from "@tastik/contracts";
import { z } from "@hono/zod-openapi";
import type { AiContext } from "@quintal/ai/server";
import type { MiddlewareHandler } from "hono";
import { defineMiddleware } from "hono/handler";
import {
  errorAnswers,
  guardedRoutes,
  requireAccount,
  validatedRoutes,
  type AccountVariables,
} from "@quintal/api/server";
import {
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
} from "../features/lists/domain.ts";
import type {
  AttachmentStore,
  FileStore,
  StorageRules,
  Thumbnailer,
} from "../features/attachments/domain.ts";
import type { ImportStore } from "../features/imports/domain.ts";
import type { ListRooms } from "../features/live/domain.ts";
import type { InvitationEmail, SharingStore } from "../features/sharing/domain.ts";
import { accountListsContext } from "./contexts.ts";

export interface TastikDependencies extends SubscriptionsDependencies {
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
  imports: ImportStore;
  ai: AiContext;
  reporting: ServerErrorReporting;
}

export type AccountEnv<Bindings extends TastikDependencies = TastikDependencies> = {
  Bindings: Bindings;
  Variables: AccountVariables;
};

export type TastikEnv = {
  Bindings: TastikDependencies;
  Variables: AccountVariables & { lists: ListsContext };
};

export const listParams = z.object({ listId: z.string() });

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

const openLists = defineMiddleware<TastikEnv>(async (context, next) => {
  context.set("lists", accountListsContext(context.env, context.var.accountId));
  await next();
});

export const requireSubscribed = defineMiddleware<TastikEnv>(async (context, next) => {
  await requireSubscription(subscriptionsContext(context.env), context.var.accountId);
  await next();
});

export function requireListChange(access: ListChangeAccess) {
  return defineMiddleware<TastikEnv, "/lists/:listId">(async (context, next) => {
    const { lists } = context.var;
    context.set("lists", await contextToChange(lists, context.req.param("listId"), access));
    await next();
  });
}

export const listGuards = [requireAccount<TastikEnv>(), openLists];

export function accountRoutes<Bindings extends TastikDependencies = TastikDependencies>() {
  return guardedRoutes(validatedRoutes<AccountEnv<Bindings>, ApiErrorCode>(), [requireAccount()]);
}

export function listRoutes(...guards: MiddlewareHandler<TastikEnv>[]) {
  return guardedRoutes(validatedRoutes<TastikEnv, ApiErrorCode>(), [...listGuards, ...guards]);
}
