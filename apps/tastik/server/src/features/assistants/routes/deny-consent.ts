import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { denyOAuthConsentSchema, oauthDecisionSchema } from "@tastik/contracts";
import { denyConsent } from "../domain.ts";
import {
  assistantErrorResponses,
  type AssistantsDependencies,
  assistantsContext,
} from "./shared.ts";
import { accountRoutes } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "post",
  path: "/oauth/authorize/deny",
  description: "Tells the assistant the person said no.",
  request: { body: jsonBody(denyOAuthConsentSchema) },
  responses: {
    200: {
      description: "Where to send the browser, with error=access_denied",
      content: { "application/json": { schema: oauthDecisionSchema } },
    },
    400: assistantErrorResponses[400],
    401: assistantErrorResponses[401],
    429: assistantErrorResponses[429],
  },
});

export const denyConsentRoute = accountRoutes<AssistantsDependencies>().openapi(
  route,
  async (context) => {
    const { request } = context.req.valid("json");
    return context.json(await denyConsent(assistantsContext(context.env), request), 200);
  },
);
