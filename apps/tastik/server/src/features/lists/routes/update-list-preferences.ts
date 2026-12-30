import { listPreferencesSchema, updateListPreferencesSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateListPreferences } from "../domain.ts";
import { errors, listParams, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}/preferences",
  request: { params: listParams, body: jsonBody(updateListPreferencesSchema) },
  responses: {
    200: {
      description: "How this account now sorts and filters the list",
      content: { "application/json": { schema: listPreferencesSchema } },
    },
    ...errors(400, 401, 404, 429),
  },
});

export const updateListPreferencesRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(await updateListPreferences(context.var.lists, listId, changes), 200);
});
