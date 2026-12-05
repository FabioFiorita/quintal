import { receivedInvitationsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { receivedInvitations } from "../domain.ts";
import { errorResponses, listRoutes, sharingContext } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/invitations",
  responses: {
    200: {
      description:
        "Invitations to this account's email address, oldest first; empty until the address is verified",
      content: { "application/json": { schema: receivedInvitationsSchema } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
  },
});

export const receivedInvitationsRoute = listRoutes().openapi(route, async (context) =>
  context.json(await receivedInvitations(await sharingContext(context)), 200),
);
