import { listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { getList } from "../domain.ts";
import { errorResponses, listParams, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/lists/{listId}",
  request: { params: listParams },
  responses: {
    200: {
      description: "The list with its items in order",
      content: { "application/json": { schema: listDetailSchema } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
  },
});

export const getListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  return context.json(await getList(await listsContext(context), listId), 200);
});
