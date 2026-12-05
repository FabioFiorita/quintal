import { createRoute } from "@hono/zod-openapi";
import { connectedAssistantsSchema } from "@tastik/contracts";
import { connectedAssistants } from "../domain.ts";
import {
  assistantErrorResponses,
  assistantRoutes,
  assistantsContext,
  signedInAssistantsAccount,
} from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/account/assistants",
  description:
    "The AI assistants connected to the account, newest first. Open without a subscription.",
  responses: {
    200: {
      description: "Connected assistants",
      content: { "application/json": { schema: connectedAssistantsSchema } },
    },
    401: assistantErrorResponses[401],
  },
});

export const listAssistantsRoute = assistantRoutes().openapi(route, async (context) => {
  const accountId = await signedInAssistantsAccount(context);
  return context.json(await connectedAssistants(assistantsContext(context.env), accountId), 200);
});
