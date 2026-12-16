import { createRoute } from "@hono/zod-openapi";
import { stopSharing } from "../domain.ts";
import {
  errorResponses,
  listParams,
  listRoutes,
  sharingContext,
} from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/sharing",
  request: { params: listParams },
  responses: {
    204: { description: "Every editor and pending invitation removed" },
    401: errorResponses[401],
    403: errorResponses[403],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const stopSharingRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  await stopSharing(await sharingContext(context, "personal"), listId);
  return context.body(null, 204);
});
