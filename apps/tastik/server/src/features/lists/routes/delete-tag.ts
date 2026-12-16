import { createRoute } from "@hono/zod-openapi";
import { deleteTag } from "../domain.ts";
import { errorResponses, listRoutes, listChangeContext, tagParams } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/tags/{tagId}",
  request: { params: tagParams },
  responses: {
    204: { description: "Tag deleted; its items have no tag" },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const deleteTagRoute = listRoutes().openapi(route, async (context) => {
  const { listId, tagId } = context.req.valid("param");
  await deleteTag(await listChangeContext(context, listId, "reduce"), listId, tagId);
  return context.body(null, 204);
});
