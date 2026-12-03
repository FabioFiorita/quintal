import { listsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { listLists } from "../domain.ts";
import { errorResponses, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/lists",
  responses: {
    200: {
      description: "The account's lists, newest first",
      content: { "application/json": { schema: listsSchema } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
  },
});

export const listListsRoute = listRoutes().openapi(route, async (context) =>
  context.json(await listLists(await listsContext(context)), 200),
);
