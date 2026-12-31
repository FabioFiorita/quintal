import { createRoute } from "@hono/zod-openapi";
import { registerPhoneSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { errors, personRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "put",
  path: "/notifications/phone",
  description:
    "This phone gets the account's notifications for as long as it stays signed in. Signing it out, from here or anywhere else, stops them.",
  request: { body: jsonBody(registerPhoneSchema) },
  responses: { 204: { description: "Kept" }, ...errors(400, 401, 429) },
});

export const registerPhoneRoute = personRoutes().openapi(
  route,
  async ({ env, var: known, req, body }) => {
    await env.phones.register(known.sessionId, req.valid("json"));
    return body(null, 204);
  },
);
