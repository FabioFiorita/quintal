import type { ServerErrorReporting } from "@quintal/integrations/server";
import {
  apiErrorSchema,
  apiErrorWithAiSchema,
  hasThumbnail,
  isDone,
  isV4FreeKind,
  itemFields,
  listSettingsFor,
  newAccountPreferences,
  newItemDefaults,
  newListDefaults,
  newListPreferences,
  versionedItemFields,
  type ApiErrorCode,
} from "@tastik/contracts";
import { localeFrom } from "@quintal/auth/server";
import { z } from "@hono/zod-openapi";
import type { AiContext } from "@quintal/ai/server";
import type { Context } from "hono";
import { describeErrors, signedInAccount, validatedRoutes } from "@quintal/api/server";
import {
  inFreeTrial,
  requireSubscription,
  SubscriptionsError,
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "@quintal/subscriptions/server";
import {
  listOwner,
  ListsError,
  type ListKind,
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
  limits: ListRules["limits"] &
    StorageRules & { thumbnailBytes: number; aiRequestsPerMonth: number };
  rooms: ListRooms;
  liveSecret: string;
  ai: Pick<AiContext, "model" | "usage">;
  reporting: ServerErrorReporting;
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
  402: "The account has no active subscription (subscription_required), or, for someone else's change inside a list, the list's owner has none (owner_subscription_required)",
  403: "Only the list's owner can make this change, or the account's email isn't verified",
  404: "The list, item, tag, attachment, invitation or collaborator doesn't exist for this account",
  409: "A fair-use limit or the storage cap was reached, the id is already used, the starter list was made and deleted, the item changed since the edit began, or the person is already on the list",
  413: "The file is larger than 25 MiB",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export const aiErrorResponses = describeErrors(apiErrorWithAiSchema, {
  429: "Too many changes in the last minute, or the account used this month's AI requests (ai_limit_reached, with resetsAt)",
  503: "The subscription couldn't be checked, or the model failed (ai_failed); try again",
});

export const statusFor: Record<ListsErrorCode, 400 | 401 | 402 | 403 | 404 | 409 | 413 | 429> = {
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
  forbidden: 403,
  email_not_verified: 403,
  invitation_not_found: 404,
  collaborator_not_found: 404,
  already_on_list: 409,
  collaborator_limit_reached: 409,
  attachment_not_found: 404,
  file_too_large: 413,
  storage_limit_exceeded: 409,
  owner_subscription_required: 402,
  starter_list_made: 409,
};

export function declaredSize(contentLength: string | undefined) {
  const size = Number(contentLength);
  if (contentLength === undefined || !Number.isSafeInteger(size) || size < 0) {
    throw new ListsError("invalid_input");
  }
  return size;
}

export function listRoutes() {
  return validatedRoutes<ListsEnv, ApiErrorCode>();
}

function storageContext({ attachments, limits, revenueCat }: ListsDependencies): StorageContext {
  return {
    store: attachments,
    rules: limits,
    inFreeTrial: (accountId) => inFreeTrial(revenueCat, accountId),
  };
}

export function aiContext(context: Context<ListsEnv>): AiContext {
  const { ai, limits, now } = context.env;
  return { ...ai, monthlyLimit: limits.aiRequestsPerMonth, now };
}

export type ListsAccess = "read" | "personal" | "subscribed";

export function accountListsContext(env: ListsDependencies, accountId: string): ListsContext {
  return {
    store: env.lists,
    rules: {
      limits: env.limits,
      itemFields,
      versionedItemFields,
      newItemDefaults,
      newListDefaults,
      listSettingsFor,
      isDone,
      newListPreferences,
      newAccountPreferences,
    },
    accountId,
    now: env.now,
    newId: () => crypto.randomUUID(),
    ensureRoom: (ownerId, bytes) => ensureRoom(storageContext(env), ownerId, bytes),
  };
}

async function signedInListsContext(context: Context<ListsEnv>) {
  const accountId = await signedInAccount(
    context.env,
    context.req.raw,
    (code) => new ListsError(code),
  );
  return accountListsContext(context.env, accountId);
}

export async function listsContext(
  context: Context<ListsEnv>,
  access: ListsAccess,
): Promise<ListsContext> {
  const lists = await signedInListsContext(context);
  if (access === "subscribed") {
    await requireSubscription(subscriptionsContext(context.env), lists.accountId);
  }
  return lists;
}

export async function requireOwnerSubscription(
  env: ListsDependencies,
  lists: ListsContext,
  listId: string,
) {
  await checkOwnerSubscription(env, lists.accountId, await listOwner(lists, listId));
}

async function checkOwnerSubscription(env: ListsDependencies, accountId: string, ownerId: string) {
  try {
    await requireSubscription(subscriptionsContext(env), ownerId);
  } catch (error) {
    const ownerLapsed =
      error instanceof SubscriptionsError && error.code === "subscription_required";
    if (ownerLapsed && ownerId !== accountId) {
      throw new ListsError("owner_subscription_required");
    }
    throw error;
  }
}

export async function createListContext(context: Context<ListsEnv>, kind: ListKind) {
  const lists = await signedInListsContext(context);
  try {
    await requireSubscription(subscriptionsContext(context.env), lists.accountId);
    return lists;
  } catch (error) {
    if (
      !(error instanceof SubscriptionsError && error.code === "subscription_required") ||
      !isV4FreeKind(kind)
    )
      throw error;
    return { ...lists, store: await lists.store.forV4Owner(lists.accountId, undefined, false) };
  }
}

export async function listChangeContext(
  context: Context<ListsEnv>,
  listId: string,
  access: "edit" | "reduce" | "paid" = "edit",
): Promise<ListsContext> {
  const lists = await signedInListsContext(context);
  try {
    await requireOwnerSubscription(context.env, lists, listId);
    return lists;
  } catch (error) {
    if (
      !(error instanceof SubscriptionsError && error.code === "subscription_required") ||
      access === "paid"
    )
      throw error;
    return {
      ...lists,
      store: await lists.store.forV4Owner(lists.accountId, listId, access === "reduce"),
    };
  }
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

export async function attachmentsContext(context: Context<ListsEnv>): Promise<AttachmentsContext> {
  const { accountId } = await listsContext(context, "read");
  return accountAttachmentsContext(context.env, accountId);
}

export async function attachmentChangeContext(
  context: Context<ListsEnv>,
  listId: string,
): Promise<AttachmentsContext> {
  const { accountId } = await listChangeContext(context, listId, "paid");
  return accountAttachmentsContext(context.env, accountId);
}

export async function sharingContext(
  context: Context<ListsEnv>,
  access: ListsAccess,
): Promise<SharingContext> {
  const lists = await listsContext(context, access);
  return {
    ...lists,
    sharing: context.env.sharing,
    requireOwnerSubscription: (ownerId) =>
      checkOwnerSubscription(context.env, lists.accountId, ownerId),
    locale: localeFrom(context.req.header("accept-language")),
    sendInvitation: context.env.sendInvitation,
    rooms: context.env.rooms,
  };
}
