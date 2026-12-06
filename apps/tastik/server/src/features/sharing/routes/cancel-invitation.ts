import { createRoute, z } from "@hono/zod-openapi";
import { cancelInvitation } from "../domain.ts";
import { errorResponses, listRoutes, sharingContext } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/invitations/{invitationId}",
  request: { params: z.object({ listId: z.string(), invitationId: z.string() }) },
  responses: {
    204: { description: "Invitation withdrawn" },
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const cancelInvitationRoute = listRoutes().openapi(route, async (context) => {
  const { listId, invitationId } = context.req.valid("param");
  await cancelInvitation(await sharingContext(context, "subscribed"), listId, invitationId);
  return context.body(null, 204);
});
