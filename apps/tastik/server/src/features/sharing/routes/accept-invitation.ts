import { listSchema } from "@tastik/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { acceptInvitation } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/invitations/{invitationId}/accept",
  request: { params: z.object({ invitationId: z.string() }) },
  responses: {
    200: {
      description: "The account is now an editor of the list",
      content: { "application/json": { schema: listSchema } },
    },
    ...errors(401, 402, 403, 404, 429, 503),
  },
});

export const acceptInvitationRoute = listRoutes().openapi(route, async (context) => {
  const { invitationId } = context.req.valid("param");
  return context.json(await acceptInvitation(sharingContext(context), invitationId), 200);
});
