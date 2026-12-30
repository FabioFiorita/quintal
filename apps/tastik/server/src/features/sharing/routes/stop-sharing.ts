import { createRoute } from "@hono/zod-openapi";
import { stopSharing } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listParams, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/sharing",
  request: { params: listParams },
  responses: {
    204: { description: "Every editor and pending invitation removed" },
    ...errors(401, 403, 404, 429),
  },
});

export const stopSharingRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  await stopSharing(sharingContext(context), listId);
  return context.body(null, 204);
});
