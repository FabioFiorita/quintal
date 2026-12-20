import { describeListSchema, itemFromDraft, listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { generateForAccount } from "@quintal/ai/server";
import { describeListRequest } from "../ai.ts";
import { createListWithItems, ensureRoomForList, existingListFrom } from "../domain.ts";
import {
  aiContext,
  aiErrorResponses,
  errorResponses,
  listRoutes,
  requireSubscribed,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/describe-v1",
  request: { body: jsonBody(describeListSchema) },
  responses: {
    201: {
      description:
        "A new list with its name, kind, icon and first items, made from the description",
      content: { "application/json": { schema: listDetailSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    409: errorResponses[409],
    429: aiErrorResponses[429],
    503: aiErrorResponses[503],
  },
});

export const describeListRoute = listRoutes(requireSubscribed).openapi(route, async (context) => {
  const { id, description } = context.req.valid("json");
  const lists = context.var.lists;
  const existing = await existingListFrom(lists, id);
  if (existing) return context.json(existing, 201);
  await ensureRoomForList(lists);
  const answer = await generateForAccount(
    aiContext(context),
    lists.accountId,
    describeListRequest(description),
  );
  const { items, ...list } = answer;
  return context.json(
    await createListWithItems(
      lists,
      { id, ...list },
      items.map((draft) => itemFromDraft(list.kind, draft)),
    ),
    201,
  );
});
