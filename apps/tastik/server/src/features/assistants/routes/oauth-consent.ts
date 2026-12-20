import { createRoute } from "@hono/zod-openapi";
import {
  oauthAuthorizeRequestSchema,
  oauthConsentSchema,
  redirectHost,
  requestedScope,
} from "@tastik/contracts";
import { clientAsking } from "../domain.ts";
import {
  assistantErrorResponses,
  type AssistantsDependencies,
  assistantsContext,
} from "./shared.ts";
import { accountRoutes } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/oauth/authorize",
  description:
    "What the consent screen shows for an assistant's authorization request: who asks, where the answer goes and what it asked for.",
  request: { query: oauthAuthorizeRequestSchema },
  responses: {
    200: {
      description: "The request is valid and waits for the person's choice",
      content: { "application/json": { schema: oauthConsentSchema } },
    },
    400: assistantErrorResponses[400],
    401: assistantErrorResponses[401],
  },
});

export const oauthConsentRoute = accountRoutes<AssistantsDependencies>().openapi(
  route,
  async (context) => {
    const request = context.req.valid("query");
    const client = await clientAsking(assistantsContext(context.env), request);
    return context.json(
      {
        clientName: client.name,
        redirectHost: redirectHost(request.redirect_uri),
        requestedScope: requestedScope(request.scope),
      },
      200,
    );
  },
);
