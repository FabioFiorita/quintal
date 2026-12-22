import { createDraftedListSchema, itemFromDraft, listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createListWithItems, existingListFrom } from "../domain.ts";
import { errorResponses, listRoutes, requireSubscribed } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/drafted-v1",
  request: { body: jsonBody(createDraftedListSchema) },
  responses: {
    201: {
      description: "The list a chat put together, saved with its items",
      content: { "application/json": { schema: listDetailSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const createDraftedListRoute = listRoutes(requireSubscribed).openapi(
  route,
  async (context) => {
    const { items, ...list } = context.req.valid("json");
    const { lists } = context.var;
    const existing = await existingListFrom(lists, list.id);
    if (existing) return context.json(existing, 201);
    const drafts = items.map((draft) => itemFromDraft(list.kind, draft));
    return context.json(await createListWithItems(lists, list, drafts), 201);
  },
);
