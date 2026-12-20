import { createRoute } from "@hono/zod-openapi";
import { deleteItem } from "../domain.ts";
import { errorResponses, itemParams, listRoutes, requireListChange } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/items/{itemId}",
  request: { params: itemParams },
  responses: {
    204: { description: "Item deleted" },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const deleteItemRoute = listRoutes(requireListChange("reduce")).openapi(
  route,
  async (context) => {
    const { listId, itemId } = context.req.valid("param");
    await deleteItem(context.var.lists, listId, itemId);
    return context.body(null, 204);
  },
);
