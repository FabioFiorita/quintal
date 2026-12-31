import { AccountRefused } from "@quintal/api/contracts/rules";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { errorAnswers, validatedRoutes } from "@quintal/api/server";
import type { AuthDependencies } from "@quintal/auth/server";
import { requireSubscription, subscriptionsContext } from "@quintal/subscriptions/server";
import { apiErrorSchema, type ApiErrorCode } from "@tastik/contracts";

import { requireListPlan } from "../../lists/domain.ts";
import { accountListsContext } from "../../../http/contexts.ts";
import type { TastikDependencies } from "../../../http/routes.ts";
import type { AssistantsContext, AssistantStore, OAuthErrorCode } from "../domain.ts";
import { webCryptoSecrets } from "../secrets.ts";

export interface AssistantsDependencies
  extends TastikDependencies, Pick<AuthDependencies, "allowAuthAttempt"> {
  assistants: AssistantStore;
  origin: string;
}

export type AssistantsEnv = { Bindings: AssistantsDependencies };

export function assistantsContext(env: AssistantsDependencies): AssistantsContext {
  return {
    store: env.assistants,
    secrets: webCryptoSecrets,
    origin: env.origin,
    now: env.now,
    newId: () => crypto.randomUUID(),
  };
}

export async function changeByAssistant<Result>(
  env: AssistantsDependencies,
  accountId: string,
  listId: string | undefined,
  make: () => Promise<Result>,
) {
  await requireSubscription(subscriptionsContext(env), accountId);
  if (listId !== undefined) await requireListPlan(accountListsContext(env, accountId), listId);
  if (!(await env.allowChange(accountId))) throw new AccountRefused("too_many_changes");
  const made = await make();
  if (listId !== undefined) env.rooms.changed(listId);
  return made;
}

export async function allowOAuthAttempt(context: Context<AssistantsEnv>) {
  if (!(await context.env.allowAuthAttempt(context.req.raw))) {
    throw new AccountRefused("too_many_changes");
  }
}

export function assistantRoutes() {
  return validatedRoutes<AssistantsEnv, ApiErrorCode>();
}

const oauthErrorSchema = z.object({
  error: z.string(),
  error_description: z.string().optional(),
});

export function oauthRoutes(
  invalid: Extract<OAuthErrorCode, "invalid_request" | "invalid_client_metadata">,
) {
  return new OpenAPIHono<AssistantsEnv>({
    defaultHook: (result, context) => {
      if (result.success) return;
      return context.json({ error: invalid }, 400, { "cache-control": "no-store" });
    },
  });
}

export const oauthErrors = errorAnswers(oauthErrorSchema, {
  400: "The request breaks the OAuth rules; error names which one",
  429: "Too many attempts from this address in the last minute",
});

export const assistantErrors = errorAnswers(apiErrorSchema, {
  400: "The input is invalid, or the authorization request doesn't match a registered assistant (oauth_request_invalid)",
  401: "Not signed in",
  402: "The account has no active subscription",
  404: "The assistant isn't connected to this account, or the list or item doesn't exist",
  409: "The storage cap was reached",
  410: "The upload link was used already or expired",
  413: "The file is larger than 25 MiB",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});
