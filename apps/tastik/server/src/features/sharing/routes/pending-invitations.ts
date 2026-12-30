import { invitationsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { pendingInvitations } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listParams, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/lists/{listId}/invitations",
  request: { params: listParams },
  responses: {
    200: {
      description: "The list's invitations nobody has accepted yet, oldest first",
      content: { "application/json": { schema: invitationsSchema } },
    },
    ...errors(401, 403, 404),
  },
});

export const pendingInvitationsRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  return context.json(await pendingInvitations(sharingContext(context), listId), 200);
});
