import { duplicateItemSchema, itemSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { duplicateItem } from "../domain.ts";
import { errorResponses, itemParams, listRoutes, requireListChange } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/{itemId}/duplicate",
  request: { params: itemParams, body: jsonBody(duplicateItemSchema) },
  responses: {
    201: {
      description: "A copy right after the item, unticked; a kanban card keeps its stage",
      content: { "application/json": { schema: itemSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
    409: errorResponses[409],
  },
});

export const duplicateItemRoute = listRoutes(requireListChange("edit")).openapi(
  route,
  async (context) => {
    const { listId, itemId } = context.req.valid("param");
    const input = context.req.valid("json");
    return context.json(await duplicateItem(context.var.lists, listId, itemId, input), 201);
  },
);
