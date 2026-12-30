import { createRoute } from "@hono/zod-openapi";
import { deleteList } from "../domain.ts";
import { errors, listParams, listRoutes, requireListChange } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}",
  request: { params: listParams },
  responses: {
    204: { description: "List and its items deleted; only the owner can" },
    ...errors(401, 402, 403, 404, 429, 503),
  },
});

export const deleteListRoute = listRoutes(requireListChange("reduce")).openapi(
  route,
  async (context) => {
    const { listId } = context.req.valid("param");
    await deleteList(context.var.lists, listId);
    return context.body(null, 204);
  },
);
