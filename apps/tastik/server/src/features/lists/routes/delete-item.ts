import { createRoute } from "@hono/zod-openapi";
import { deleteItem } from "../domain.ts";
import { itemParams } from "./shared.ts";
import { errors, listRoutes, requireListChange } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/items/{itemId}",
  request: { params: itemParams },
  responses: {
    204: { description: "Item deleted" },
    ...errors(401, 402, 404, 429, 503),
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
