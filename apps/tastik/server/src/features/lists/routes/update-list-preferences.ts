import { listPreferencesSchema, updateListPreferencesSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { updateListPreferences } from "../domain.ts";
import { errorResponses, json, listParams, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}/preferences",
  request: { params: listParams, body: json(updateListPreferencesSchema) },
  responses: {
    200: {
      description: "How this account now sorts and filters the list",
      content: { "application/json": { schema: listPreferencesSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const updateListPreferencesRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(
    await updateListPreferences(await listsContext(context), listId, changes),
    200,
  );
});
