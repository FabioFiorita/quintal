import { itemSchema, updateItemSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateItem } from "../domain.ts";
import { itemParams } from "./shared.ts";
import { errors, listRoutes, requireListChange } from "../../../http/routes.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}/items/{itemId}",
  request: { params: itemParams, body: jsonBody(updateItemSchema) },
  responses: {
    200: { description: "Item changed", content: { "application/json": { schema: itemSchema } } },
    ...errors(400, 401, 402, 404, 409, 429, 503),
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
