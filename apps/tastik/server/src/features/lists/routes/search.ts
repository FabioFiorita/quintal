import { searchQuerySchema, searchResultsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { search } from "../domain.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/search",
  request: { query: searchQuerySchema },
  responses: {
    200: {
      description: "Lists, tags and items that match, up to the result limit",
      content: { "application/json": { schema: searchResultsSchema } },
    },
    ...errors(400, 401),
  },
});

export const searchRoute = listRoutes().openapi(route, async (context) => {
  const { q } = context.req.valid("query");
  return context.json(await search(context.var.lists, q), 200);
});
