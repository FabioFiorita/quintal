import { bulkItemsSchema, listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { bulkChangeItems } from "../domain.ts";
import { errorResponses, listParams, listRoutes, listChangeContext } from "./shared.ts";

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
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
  },
});

export const bulkItemsRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const change = context.req.valid("json");
  return context.json(
    await bulkChangeItems(
      await listChangeContext(
        context,
        listId,
        change.action === "delete" || change.action === "deleteCompleted" ? "reduce" : "edit",
      ),
      listId,
      change,
    ),
    200,
  );
});
