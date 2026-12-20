import { createRoute, z } from "@hono/zod-openapi";
import { disconnectAssistant } from "../domain.ts";
import {
  assistantErrorResponses,
  type AssistantsDependencies,
  assistantsContext,
} from "./shared.ts";
import { accountRoutes } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/account/assistants/{assistantId}",
  description:
    "Disconnects the assistant: its tokens and upload links stop working at once. Open without a subscription.",
  request: { params: z.object({ assistantId: z.string() }) },
  responses: {
    204: { description: "Disconnected" },
    401: assistantErrorResponses[401],
    404: assistantErrorResponses[404],
    429: assistantErrorResponses[429],
  },
});

export const disconnectAssistantRoute = accountRoutes<AssistantsDependencies>().openapi(
  route,
  async (context) => {
    const { accountId } = context.var;
    const { assistantId } = context.req.valid("param");
    await disconnectAssistant(assistantsContext(context.env), accountId, assistantId);
    return context.body(null, 204);
  },
);
