import { accountPreferencesSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { accountPreferences } from "../domain.ts";
import { errorResponses, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/preferences",
  responses: {
    200: {
      description: "How the account sorts its lists, and the list it had open last",
      content: { "application/json": { schema: accountPreferencesSchema } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
  },
});

export const getPreferencesRoute = listRoutes().openapi(route, async (context) =>
  context.json(await accountPreferences(await listsContext(context)), 200),
);
