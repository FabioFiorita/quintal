import { createItemSchema, itemSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createItem } from "../domain.ts";
import { errorResponses, listParams, listRoutes, listChangeContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items",
  request: { params: listParams, body: jsonBody(createItemSchema) },
  responses: {
    201: {
      description: "Item added at the end of the list",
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

export const createItemRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(
    await createItem(await listChangeContext(context, listId), listId, input),
    201,
  );
});
