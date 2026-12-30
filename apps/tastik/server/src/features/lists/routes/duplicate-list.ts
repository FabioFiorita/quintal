import { duplicateListSchema, listSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { duplicateList } from "../domain.ts";
import { errors, listParams, listRoutes, requireSubscribed } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/duplicate",
  request: { params: listParams, body: jsonBody(duplicateListSchema) },
  responses: {
    201: {
      description: "A copy of the list with its settings and items, keeping their state",
      content: { "application/json": { schema: listSchema } },
    },
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const duplicateListRoute = listRoutes(requireSubscribed).openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(await duplicateList(context.var.lists, listId, input), 201);
});
