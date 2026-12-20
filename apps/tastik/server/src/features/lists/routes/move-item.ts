import { listDetailSchema, moveItemSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { moveItem } from "../domain.ts";
import { errorResponses, itemParams, listRoutes, requireListChange } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/{itemId}/move",
  request: { params: itemParams, body: jsonBody(moveItemSchema) },
  responses: {
    200: {
      description: "The list in its new order",
      content: { "application/json": { schema: listDetailSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const moveItemRoute = listRoutes(requireListChange("edit")).openapi(
  route,
  async (context) => {
    const { listId, itemId } = context.req.valid("param");
    const move = context.req.valid("json");
    return context.json(await moveItem(context.var.lists, listId, itemId, move), 200);
  },
);
