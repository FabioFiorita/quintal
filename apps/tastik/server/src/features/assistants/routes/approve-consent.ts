import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { approveOAuthConsentSchema, oauthDecisionSchema } from "@tastik/contracts";
import { approveConsent } from "../domain.ts";
import {
  assistantErrorResponses,
  assistantRoutes,
  assistantsContext,
  signedInAssistantsAccount,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/oauth/authorize/approve",
  description:
    "Connects the assistant with the access the person chose. Works without a subscription, so a lapsed subscriber can still connect one to read.",
  request: { body: jsonBody(approveOAuthConsentSchema) },
  responses: {
    200: {
      description: "Where to send the browser, with a single-use code that expires in 5 minutes",
      content: { "application/json": { schema: oauthDecisionSchema } },
    },
    400: assistantErrorResponses[400],
    401: assistantErrorResponses[401],
    429: assistantErrorResponses[429],
  },
});

export const approveConsentRoute = assistantRoutes().openapi(route, async (context) => {
  const accountId = await signedInAssistantsAccount(context);
  const { request, scope } = context.req.valid("json");
  return context.json(
    await approveConsent(assistantsContext(context.env), accountId, request, scope),
    200,
  );
});
