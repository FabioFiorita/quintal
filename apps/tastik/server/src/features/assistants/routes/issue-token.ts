import { createRoute, z } from "@hono/zod-openapi";
import { exchangeCode, refreshTokens } from "../domain.ts";
import {
  allowOAuthAttempt,
  assistantsContext,
  oauthErrorResponses,
  oauthRoutes,
} from "./shared.ts";

const tokenRequestSchema = z.discriminatedUnion("grant_type", [
  z.object({
    grant_type: z.literal("authorization_code"),
    code: z.string().min(1),
    code_verifier: z.string().min(1),
    redirect_uri: z.string().min(1),
    client_id: z.string().min(1),
    resource: z.string().optional(),
  }),
  z.object({
    grant_type: z.literal("refresh_token"),
    refresh_token: z.string().min(1),
    client_id: z.string().min(1),
    resource: z.string().optional(),
    scope: z.string().optional(),
  }),
]);

const tokensSchema = z.object({
  access_token: z.string(),
  token_type: z.literal("Bearer"),
  expires_in: z.int(),
  refresh_token: z.string(),
  scope: z.string(),
});

const route = createRoute({
  method: "post",
  path: "/oauth/token",
  description:
    "Trades an authorization code and its PKCE verifier, or a refresh token, for a new access token and refresh token. A refresh token works once.",
  request: {
    body: {
      required: true,
      content: { "application/x-www-form-urlencoded": { schema: tokenRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "New tokens",
      content: { "application/json": { schema: tokensSchema } },
    },
    400: oauthErrorResponses[400],
    429: oauthErrorResponses[429],
  },
});

export const issueTokenRoute = oauthRoutes("invalid_request").openapi(route, async (context) => {
  await allowOAuthAttempt(context);
  const input = context.req.valid("form");
  const assistants = assistantsContext(context.env);
  const tokens =
    input.grant_type === "authorization_code"
      ? await exchangeCode(assistants, input)
      : await refreshTokens(assistants, input);
  return context.json(tokens, 200, { "cache-control": "no-store", pragma: "no-cache" });
});
