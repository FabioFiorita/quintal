import { createRoute } from "@hono/zod-openapi";
import { leaveList } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listParams, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/leave",
  request: { params: listParams },
  responses: {
    204: { description: "The editor left; the owner can't leave their own list" },
    ...errors(401, 403, 404, 429),
  },
});

export const leaveListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  await leaveList(sharingContext(context), listId);
  return context.body(null, 204);
});
