import { createRoute, z } from "@hono/zod-openapi";
import { declineInvitation } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "delete",
  path: "/invitations/{invitationId}",
  request: { params: z.object({ invitationId: z.string() }) },
  responses: {
    204: { description: "Invitation declined" },
    ...errors(401, 404, 429),
  },
});

export const declineInvitationRoute = listRoutes().openapi(route, async (context) => {
  const { invitationId } = context.req.valid("param");
  await declineInvitation(sharingContext(context), invitationId);
  return context.body(null, 204);
});
