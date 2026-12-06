import { duplicateListSchema, listSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { duplicateList } from "../domain.ts";
import { errorResponses, listParams, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/duplicate",
  request: { params: listParams, body: jsonBody(duplicateListSchema) },
  responses: {
    201: {
      description: "A copy of the list with its settings and items, keeping their state",
      content: { "application/json": { schema: listSchema } },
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

export const duplicateListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(
    await duplicateList(await listsContext(context, "subscribed"), listId, input),
    201,
  );
});
