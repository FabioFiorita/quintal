import { listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { getList } from "../domain.ts";
import { errors, listParams, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/lists/{listId}",
  request: { params: listParams },
  responses: {
    200: {
      description: "The list with its items in order",
      content: { "application/json": { schema: listDetailSchema } },
    },
    ...errors(401, 404),
  },
});

export const getListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  return context.json(await getList(context.var.lists, listId), 200);
});
