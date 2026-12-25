import { bulkItemsSchema, listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { bulkChangeItems, contextToChange } from "../domain.ts";
import { errors, listParams, listRoutes } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/bulk",
  request: { params: listParams, body: jsonBody(bulkItemsSchema) },
  responses: {
    200: {
      description:
        "The list after completing, reopening, editing or deleting items, or reversing signs",
      content: { "application/json": { schema: listDetailSchema } },
    },
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const bulkItemsRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const change = context.req.valid("json");
  return context.json(
    await bulkChangeItems(
      await contextToChange(
        context.var.lists,
        listId,
        change.action === "delete" || change.action === "deleteCompleted" ? "reduce" : "edit",
      ),
      listId,
      change,
    ),
    200,
  );
});
