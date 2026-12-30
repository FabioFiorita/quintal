import { createRoute, z } from "@hono/zod-openapi";
import { cancelInvitation } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/invitations/{invitationId}",
  request: { params: z.object({ listId: z.string(), invitationId: z.string() }) },
  responses: {
    204: { description: "Invitation withdrawn" },
    ...errors(401, 403, 404, 429),
  },
});

export const cancelInvitationRoute = listRoutes().openapi(route, async (context) => {
  const { listId, invitationId } = context.req.valid("param");
  await cancelInvitation(sharingContext(context), listId, invitationId);
  return context.body(null, 204);
});
