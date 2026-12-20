import { invitationSchema, inviteSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { invite } from "../domain.ts";
import {
  errorResponses,
  listParams,
  listRoutes,
  requireSubscribed,
  sharingContext,
} from "../../lists/routes/shared.ts";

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
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const inviteRoute = listRoutes(requireSubscribed).openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(await invite(sharingContext(context), listId, input), 201);
});
