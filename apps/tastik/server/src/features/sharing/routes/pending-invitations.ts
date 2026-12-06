import { invitationsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { pendingInvitations } from "../domain.ts";
import {
  errorResponses,
  listParams,
  listRoutes,
  sharingContext,
} from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/lists/{listId}/invitations",
  request: { params: listParams },
  responses: {
    200: {
      description: "The list's invitations nobody has accepted yet, oldest first",
      content: { "application/json": { schema: invitationsSchema } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    404: errorResponses[404],
    503: errorResponses[503],
  },
});

export const pendingInvitationsRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  return context.json(
    await pendingInvitations(await sharingContext(context, "subscribed"), listId),
    200,
  );
});
