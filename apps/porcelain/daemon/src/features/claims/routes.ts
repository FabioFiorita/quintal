import { createRoute } from "@hono/zod-openapi";
import { addClaimsSchema, claimsSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, claimParams, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { addClaims, removeClaim } from "./claims.ts";

const add = createRoute({
  method: "post",
  path: "/topics/{topicId}/claims",
  description:
    "Adds claims, or updates those with the same id. The agent that looks at the change checks each one in the code, and a wrong one becomes an alert.",
  request: { params: topicParams, body: jsonBody(addClaimsSchema) },
  responses: { ...answer("All of the topic's claims", claimsSchema), ...errors(400, 401, 404) },
});

const remove = createRoute({
  method: "delete",
  path: "/topics/{topicId}/claims/{claimId}",
  request: { params: claimParams },
  responses: { 204: { description: "Removed" }, ...errors(400, 401, 404) },
});

export const claimRoutes = daemonRoutes()
  .openapi(add, (context) => {
    const { topicId } = context.req.valid("param");
    const { claims } = context.req.valid("json");
    return context.json({ claims: addClaims(context.env, topicId, claims) }, 200);
  })
  .openapi(remove, (context) => {
    const { topicId, claimId } = context.req.valid("param");
    removeClaim(context.env, topicId, claimId);
    return context.body(null, 204);
  });
