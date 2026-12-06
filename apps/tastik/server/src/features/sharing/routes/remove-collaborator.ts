import { createRoute, z } from "@hono/zod-openapi";
import { removeCollaborator } from "../domain.ts";
import { errorResponses, listRoutes, sharingContext } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/collaborators/{accountId}",
  request: { params: z.object({ listId: z.string(), accountId: z.string() }) },
  responses: {
    204: { description: "The editor no longer has the list" },
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const removeCollaboratorRoute = listRoutes().openapi(route, async (context) => {
  const { listId, accountId } = context.req.valid("param");
  await removeCollaborator(await sharingContext(context, "subscribed"), listId, accountId);
  return context.body(null, 204);
});
