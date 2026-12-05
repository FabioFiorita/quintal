import { OpenAPIHono, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { describeErrors, signedInAccount, validatedRoutes } from "@quintal/api/server";
import type { AuthDependencies } from "@quintal/auth/server";
import { apiErrorSchema, type ApiErrorCode } from "@tastik/contracts";
import { ListsError } from "../../lists/domain.ts";
import type { ListsDependencies } from "../../lists/routes/shared.ts";
import type {
  AssistantsContext,
  AssistantsErrorCode,
  AssistantStore,
  OAuthErrorCode,
} from "../domain.ts";
import { webCryptoSecrets } from "../secrets.ts";

export interface AssistantsDependencies
  extends ListsDependencies, Pick<AuthDependencies, "allowAuthAttempt"> {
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

export function signedInAssistantsAccount(context: Context<AssistantsEnv>) {
  return signedInAccount(context.env, context.req.raw, (code) => new ListsError(code));
}

export async function allowOAuthAttempt(context: Context<AssistantsEnv>) {
  if (!(await context.env.allowAuthAttempt(context.req.raw))) {
    throw new ListsError("too_many_changes");
  }
}

export function assistantRoutes() {
  return validatedRoutes<AssistantsEnv, ApiErrorCode>();
}

export const assistantsStatus: Record<AssistantsErrorCode, 400 | 404 | 410> = {
  assistant_not_found: 404,
  oauth_request_invalid: 400,
  upload_link_expired: 410,
};

export const oauthStatus: Record<OAuthErrorCode, 400> = {
  invalid_request: 400,
  invalid_grant: 400,
  invalid_target: 400,
  invalid_redirect_uri: 400,
  invalid_client_metadata: 400,
};

export const oauthErrorSchema = z.object({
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

export const oauthErrorResponses = describeErrors(oauthErrorSchema, {
  400: "The request breaks the OAuth rules; error names which one",
  429: "Too many attempts from this address in the last minute",
});

export const assistantErrorResponses = describeErrors(apiErrorSchema, {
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
