import { listMessageSchema, listReplyFrom, listReplySchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { generateForAccount } from "@quintal/ai/server";
import { jsonBody } from "@quintal/api/server";
import { listChatRequest } from "../ai.ts";
import { ensureRoomForList } from "../domain.ts";
import {
  aiContext,
  aiErrorResponses,
  errorResponses,
  listRoutes,
  requireSubscribed,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/chat-v1",
  description:
    "Reads one message about a new list with AI and answers the whole list so far with a short reply. Neither the message nor the list is saved; the app creates the list when the person asks.",
  request: { body: jsonBody(listMessageSchema) },
  responses: {
    200: {
      description: "The list so far, what to say back, and answers to tap",
      content: { "application/json": { schema: listReplySchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    409: errorResponses[409],
    429: aiErrorResponses[429],
    503: aiErrorResponses[503],
  },
});

export const chatListRoute = listRoutes(requireSubscribed).openapi(route, async (context) => {
  const { lists } = context.var;
  await ensureRoomForList(lists);
  const answer = await generateForAccount(
    aiContext(context),
    lists.accountId,
    listChatRequest(context.req.valid("json")),
  );
  return context.json(listReplyFrom(answer), 200);
});
