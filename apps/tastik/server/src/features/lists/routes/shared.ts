import {
  apiErrorSchema,
  itemFields,
  newAccountPreferences,
  newItemDefaults,
  newListDefaults,
  newListPreferences,
  versionedItemFields,
  type ApiError,
} from "@tastik/contracts";
import { OpenAPIHono, z, type Hook } from "@hono/zod-openapi";
import type { Context } from "hono";
import { requireSubscription } from "../../subscriptions/domain.ts";
import {
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "../../subscriptions/routes/shared.ts";
import {
  ListsError,
  type ListRules,
  type ListsErrorCode,
  type ListsContext,
  type ListStore,
} from "../domain.ts";

export interface ListsDependencies extends SubscriptionsDependencies {
  lists: ListStore;
  now: () => string;
  accountId: (request: Request) => Promise<string | null>;
  limits: ListRules["limits"];
  allowChange: (accountId: string) => Promise<boolean>;
}

export type ListsEnv = { Bindings: ListsDependencies };

export const listParams = z.object({ listId: z.string() });
export const itemParams = z.object({ listId: z.string(), itemId: z.string() });
export const tagParams = z.object({ listId: z.string(), tagId: z.string() });

const error = (description: string) => ({
  description,
  content: { "application/json": { schema: apiErrorSchema } },
});

export const errorResponses = {
  400: error("The input is invalid, or the item's kind doesn't belong in the list"),
  401: error("Not signed in"),
  402: error("The account has no active subscription"),
  404: error("The list, item or tag doesn't exist for this account"),
  409: error(
    "A fair-use limit was reached, the id is already used, or the item changed since the edit began",
  ),
  429: error("Too many changes in the last minute"),
  503: error("The subscription couldn't be checked; try again"),
};

export const json = <Schema extends z.ZodType>(schema: Schema) => ({
  required: true,
  content: { "application/json": { schema } },
});

export const statusFor: Record<ListsErrorCode, 400 | 401 | 404 | 409 | 429> = {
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
};

const invalidInput: Hook<unknown, ListsEnv, string, unknown> = (result, context) => {
  if (!result.success) return context.json({ error: "invalid_input" } satisfies ApiError, 400);
};

export function listRoutes() {
  return new OpenAPIHono<ListsEnv>({ defaultHook: invalidInput });
}

export async function listsContext(context: Context<ListsEnv>): Promise<ListsContext> {
  const { lists, now, accountId, limits, allowChange } = context.env;
  const ownerId = await accountId(context.req.raw);
  if (!ownerId) throw new ListsError("not_signed_in");
  if (context.req.method !== "GET" && !(await allowChange(ownerId))) {
    throw new ListsError("too_many_changes");
  }
  await requireSubscription(subscriptionsContext(context.env), ownerId);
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
  };
}
