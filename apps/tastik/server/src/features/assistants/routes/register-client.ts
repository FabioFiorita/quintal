import { createRoute, z } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { registerClient } from "../domain.ts";
import {
  allowOAuthAttempt,
  assistantsContext,
  oauthErrorResponses,
  oauthRoutes,
} from "./shared.ts";

const clientMetadataSchema = z.looseObject({
  redirect_uris: z.array(z.string().max(2_000)).min(1).max(10),
  client_name: z.string().max(200).optional(),
});

const registeredClientSchema = z.object({
  client_id: z.string(),
  client_id_issued_at: z.int(),
  client_name: z.string().optional(),
  redirect_uris: z.array(z.string()),
  grant_types: z.array(z.string()),
  response_types: z.array(z.string()),
  token_endpoint_auth_method: z.literal("none"),
});

const route = createRoute({
  method: "post",
  path: "/oauth/register",
  description:
    "OAuth dynamic client registration (RFC 7591) for AI assistants. Every client is public and proves itself with PKCE.",
  request: { body: jsonBody(clientMetadataSchema) },
  responses: {
    201: {
      description: "The assistant is registered",
      content: { "application/json": { schema: registeredClientSchema } },
    },
    400: oauthErrorResponses[400],
    429: oauthErrorResponses[429],
  },
});

export const registerClientRoute = oauthRoutes("invalid_client_metadata").openapi(
  route,
  async (context) => {
    await allowOAuthAttempt(context);
    const registered = await registerClient(
      assistantsContext(context.env),
      context.req.valid("json"),
    );
    return context.json(registered, 201, { "cache-control": "no-store" });
  },
);
