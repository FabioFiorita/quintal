import { listsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { listLists } from "../domain.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/lists",
  responses: {
    200: {
      description: "The account's lists, newest first",
      content: { "application/json": { schema: listsSchema } },
    },
    ...errors(401),
  },
});

export const listListsRoute = listRoutes().openapi(route, async (context) =>
  context.json(await listLists(context.var.lists), 200),
);
