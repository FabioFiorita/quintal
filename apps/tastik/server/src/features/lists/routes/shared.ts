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
import { localeFrom } from "@quintal/auth/server";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import {
  describeErrors,
  signedInAccount,
  validatedRoutes,
  type SignedInDependencies,
} from "@quintal/api/server";
import {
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
import type { ListRooms } from "../../live/domain.ts";
import type { InvitationEmail, SharingContext, SharingStore } from "../../sharing/domain.ts";

export interface ListsDependencies extends SubscriptionsDependencies, SignedInDependencies {
  lists: ListStore;
  sharing: SharingStore;
  sendInvitation: (email: InvitationEmail) => Promise<void>;
  now: () => string;
  limits: ListRules["limits"];
  rooms: ListRooms;
  liveSecret: string;
}

export type ListsEnv = { Bindings: ListsDependencies };

export const listParams = z.object({ listId: z.string() });
export const itemParams = z.object({ listId: z.string(), itemId: z.string() });
export const tagParams = z.object({ listId: z.string(), tagId: z.string() });

export const errorResponses = describeErrors(apiErrorSchema, {
  400: "The input is invalid, or the item's kind doesn't belong in the list",
  401: "Not signed in",
  402: "The account has no active subscription",
  403: "Only the list's owner can make this change, or the account's email isn't verified",
  404: "The list, item, tag, invitation or collaborator doesn't exist for this account",
  409: "A fair-use limit was reached, the id is already used, the item changed since the edit began, or the person is already on the list",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export const statusFor: Record<ListsErrorCode, 400 | 401 | 403 | 404 | 409 | 429> = {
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
};

export function listRoutes() {
  return validatedRoutes<ListsEnv, ApiErrorCode>();
}

export async function listsContext(context: Context<ListsEnv>): Promise<ListsContext> {
  const { lists, now, limits } = context.env;
  const accountId = await signedInAccount(
    context.env,
    context.req.raw,
    (code) => new ListsError(code),
  );
  await requireSubscription(subscriptionsContext(context.env), accountId);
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
    accountId,
    now,
    newId: () => crypto.randomUUID(),
  };
}

export async function sharingContext(context: Context<ListsEnv>): Promise<SharingContext> {
  return {
    ...(await listsContext(context)),
    sharing: context.env.sharing,
    locale: localeFrom(context.req.header("accept-language")),
    sendInvitation: context.env.sendInvitation,
    rooms: context.env.rooms,
  };
}
