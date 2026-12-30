import { createRoute } from "@hono/zod-openapi";
import { deleteTag } from "../domain.ts";
import { tagParams } from "./shared.ts";
import { errors, listRoutes, requireListChange } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/tags/{tagId}",
  request: { params: tagParams },
  responses: {
    204: { description: "Tag deleted; its items have no tag" },
    ...errors(401, 402, 404, 429, 503),
  },
});

export const deleteTagRoute = listRoutes(requireListChange("reduce")).openapi(
  route,
  async (context) => {
    const { listId, tagId } = context.req.valid("param");
    await deleteTag(context.var.lists, listId, tagId);
    return context.body(null, 204);
  },
);
