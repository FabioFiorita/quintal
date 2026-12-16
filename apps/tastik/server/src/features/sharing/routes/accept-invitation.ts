import { listSchema } from "@tastik/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { acceptInvitation } from "../domain.ts";
import { errorResponses, listRoutes, sharingContext } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "post",
  path: "/invitations/{invitationId}/accept",
  request: { params: z.object({ invitationId: z.string() }) },
  responses: {
    200: {
      description: "The account is now an editor of the list",
      content: { "application/json": { schema: listSchema } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const acceptInvitationRoute = listRoutes().openapi(route, async (context) => {
  const { invitationId } = context.req.valid("param");
  return context.json(
    await acceptInvitation(await sharingContext(context, "personal"), invitationId),
    200,
  );
});
