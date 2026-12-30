import { invitationSchema, inviteSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { invite } from "../domain.ts";
import { sharingContext } from "../../../http/contexts.ts";
import { errors, listParams, listRoutes, requireSubscribed } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/invitations",
  request: { params: listParams, body: jsonBody(inviteSchema) },
  responses: {
    201: {
      description:
        "Invitation made and emailed in the inviter's language; inviting the same address again returns the first invitation without a second email",
      content: { "application/json": { schema: invitationSchema } },
    },
    ...errors(400, 401, 402, 403, 404, 409, 429, 503),
  },
});

export const inviteRoute = listRoutes(requireSubscribed).openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(await invite(sharingContext(context), listId, input), 201);
});
