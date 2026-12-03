import { accountPreferencesSchema, updateAccountPreferencesSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { updateAccountPreferences } from "../domain.ts";
import { errorResponses, json, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/preferences",
  request: { body: json(updateAccountPreferencesSchema) },
  responses: {
    200: {
      description: "The account's preferences after the change",
      content: { "application/json": { schema: accountPreferencesSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    429: errorResponses[429],
  },
});

export const updatePreferencesRoute = listRoutes().openapi(route, async (context) => {
  const changes = context.req.valid("json");
  return context.json(await updateAccountPreferences(await listsContext(context), changes), 200);
});
