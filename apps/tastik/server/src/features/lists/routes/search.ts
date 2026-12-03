import { searchQuerySchema, searchResultsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { search } from "../domain.ts";
import { errorResponses, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/search",
  request: { query: searchQuerySchema },
  responses: {
    200: {
      description: "Lists, tags and items that match, up to the result limit",
      content: { "application/json": { schema: searchResultsSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
  },
});

export const searchRoute = listRoutes().openapi(route, async (context) => {
  const { q } = context.req.valid("query");
  return context.json(await search(await listsContext(context), q), 200);
});
