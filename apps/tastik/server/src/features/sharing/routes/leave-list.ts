import { createRoute } from "@hono/zod-openapi";
import { leaveList } from "../domain.ts";
import {
  errorResponses,
  listParams,
  listRoutes,
  sharingContext,
} from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/leave",
  request: { params: listParams },
  responses: {
    204: { description: "The editor left; the owner can't leave their own list" },
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const leaveListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  await leaveList(await sharingContext(context), listId);
  return context.body(null, 204);
});
