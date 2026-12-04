import {
  apiErrorSchema,
  itemFields,
  newAccountPreferences,
  newItemDefaults,
  newListDefaults,
  newListPreferences,
  versionedItemFields,
  type ApiErrorCode,
} from "@tastik/contracts";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import {
  describeErrors,
  signedInAccount,
  validatedRoutes,
  type SignedInDependencies,
} from "@quintal/api/server";
import {
  inFreeTrial,
  requireSubscription,
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "@quintal/subscriptions/server";
import {
  ListsError,
  type ListRules,
  type ListsErrorCode,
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
} from "../../attachments/domain.ts";

export interface ListsDependencies extends SubscriptionsDependencies, SignedInDependencies {
  lists: ListStore;
  attachments: AttachmentStore;
  files: FileStore;
  now: () => string;
  limits: ListRules["limits"] & StorageRules;
}

export type ListsEnv = { Bindings: ListsDependencies };

export const listParams = z.object({ listId: z.string() });
export const itemParams = z.object({ listId: z.string(), itemId: z.string() });
export const tagParams = z.object({ listId: z.string(), tagId: z.string() });
export const attachmentParams = z.object({
  listId: z.string(),
  itemId: z.string(),
  attachmentId: z.string(),
});

export const errorResponses = describeErrors(apiErrorSchema, {
  400: "The input is invalid, or the item's kind doesn't belong in the list",
  401: "Not signed in",
  402: "The account has no active subscription",
  404: "The list, item, tag or attachment doesn't exist for this account",
  409: "A fair-use limit or the storage cap was reached, the id is already used, or the item changed since the edit began",
  413: "The file is larger than 25 MiB",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export const statusFor: Record<ListsErrorCode, 400 | 401 | 404 | 409 | 413 | 429> = {
  not_signed_in: 401,
  invalid_input: 400,
  item_kind_not_allowed: 400,
  list_not_found: 404,
  item_not_found: 404,
  list_limit_reached: 409,
  item_limit_reached: 409,
  too_many_changes: 429,
  id_taken: 409,
  item_changed: 409,
  tag_not_found: 404,
  tag_name_taken: 409,
  tag_limit_reached: 409,
  attachment_not_found: 404,
  file_too_large: 413,
  storage_limit_exceeded: 409,
};

export function listRoutes() {
  return validatedRoutes<ListsEnv, ApiErrorCode>();
}

function storageContext(context: Context<ListsEnv>): StorageContext {
  const { attachments, limits, revenueCat } = context.env;
  return {
    store: attachments,
    rules: limits,
    inFreeTrial: (accountId) => inFreeTrial(revenueCat, accountId),
  };
}

export type ListsAccess = "read" | "personal" | "change";

export async function listsContext(
  context: Context<ListsEnv>,
  access: ListsAccess,
): Promise<ListsContext> {
  const { lists, now, limits } = context.env;
  const ownerId = await signedInAccount(
    context.env,
    context.req.raw,
    (code) => new ListsError(code),
  );
  if (access === "change") await requireSubscription(subscriptionsContext(context.env), ownerId);
  return {
    store: lists,
    rules: {
      limits,
      itemFields,
      versionedItemFields,
      newItemDefaults,
      newListDefaults,
      newListPreferences,
      newAccountPreferences,
    },
    ownerId,
    now,
    newId: () => crypto.randomUUID(),
    ensureRoom: (ownerId, bytes) => ensureRoom(storageContext(context), ownerId, bytes),
  };
}

export async function attachmentsContext(
  context: Context<ListsEnv>,
  access: Exclude<ListsAccess, "personal">,
): Promise<AttachmentsContext> {
  const { ownerId } = await listsContext(context, access);
  return {
    ...storageContext(context),
    files: context.env.files,
    accountId: ownerId,
    now: context.env.now,
  };
}
