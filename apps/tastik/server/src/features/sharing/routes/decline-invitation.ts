import { createRoute, z } from "@hono/zod-openapi";
import { declineInvitation } from "../domain.ts";
import { errorResponses, listRoutes, sharingContext } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/invitations/{invitationId}",
  request: { params: z.object({ invitationId: z.string() }) },
  responses: {
    204: { description: "Invitation declined" },
    401: errorResponses[401],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const declineInvitationRoute = listRoutes().openapi(route, async (context) => {
  const { invitationId } = context.req.valid("param");
  await declineInvitation(await sharingContext(context, "personal"), invitationId);
  return context.body(null, 204);
});
