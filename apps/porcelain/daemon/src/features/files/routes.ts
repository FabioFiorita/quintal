import { createRoute } from "@hono/zod-openapi";
import { lendFileSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { daemonRoutes, errors, topicParams } from "../../routes.ts";

const lend = createRoute({
  method: "post",
  path: "/topics/{topicId}/files/lend",
  description:
    "Sends the account server a copy of one file of the review, which it shows and deletes within two days.",
  request: { params: topicParams, body: jsonBody(lendFileSchema) },
  responses: { 204: { description: "Sent" }, ...errors(400, 401, 403, 404, 503) },
});

export const fileRoutes = daemonRoutes().openapi(lend, async ({ env, req, body }) => {
  await env.files.lend(req.valid("param").topicId, req.valid("json").name);
  return body(null, 204);
});
