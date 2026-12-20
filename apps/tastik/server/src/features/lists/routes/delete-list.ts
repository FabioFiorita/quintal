import { createRoute } from "@hono/zod-openapi";
import { deleteList } from "../domain.ts";
import { errorResponses, listParams, listRoutes, requireListChange } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}",
  request: { params: listParams },
  responses: {
    204: { description: "List and its items deleted; only the owner can" },
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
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
