import { receivedInvitationsSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { receivedInvitations } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/invitations",
  responses: {
    200: {
      description:
        "Invitations to this account's email address, oldest first; empty until the address is verified",
      content: { "application/json": { schema: receivedInvitationsSchema } },
    },
    ...errors(401),
  },
});

export const receivedInvitationsRoute = listRoutes().openapi(route, async (context) =>
  context.json(await receivedInvitations(sharingContext(context)), 200),
);
