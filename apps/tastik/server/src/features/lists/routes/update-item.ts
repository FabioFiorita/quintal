import { itemSchema, updateItemSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateItem } from "../domain.ts";
import { errorResponses, itemParams, listRoutes, requireListChange } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}/items/{itemId}",
  request: { params: itemParams, body: jsonBody(updateItemSchema) },
  responses: {
    200: { description: "Item changed", content: { "application/json": { schema: itemSchema } } },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
    409: errorResponses[409],
  },
});

export const updateItemRoute = listRoutes(requireListChange("edit")).openapi(
  route,
  async (context) => {
    const { listId, itemId } = context.req.valid("param");
    const changes = context.req.valid("json");
    return context.json(await updateItem(context.var.lists, listId, itemId, changes), 200);
  },
);
