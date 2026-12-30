import { createRoute, z } from "@hono/zod-openapi";
import { removeCollaborator } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/collaborators/{accountId}",
  request: { params: z.object({ listId: z.string(), accountId: z.string() }) },
  responses: {
    204: { description: "The editor no longer has the list" },
    ...errors(401, 403, 404, 429),
  },
});

export const removeCollaboratorRoute = listRoutes().openapi(route, async (context) => {
  const { listId, accountId } = context.req.valid("param");
  await removeCollaborator(sharingContext(context), listId, accountId);
  return context.body(null, 204);
});
