import { createRoute } from "@hono/zod-openapi";
import {
  addClaimsSchema,
  claimChecksSchema,
  claimSchema,
  claimsSchema,
  decideSchema,
  recheckSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, claimParams, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { groupInBackground } from "../repository/related.ts";
import { addClaims, decide, removeClaim, undecide } from "./claims.ts";
import { recheckClaims, verifyClaim } from "./verify.ts";

const claimPath = "/topics/{topicId}/claims/{claimId}";

const add = createRoute({
  method: "post",
  path: "/topics/{topicId}/claims",
  description:
    "Adds claims, or updates those with the same id. A reworded claim is unchecked again. A builder that sends its claims has handed the change over, so a fresh agent starts grouping the files.",
  request: { params: topicParams, body: jsonBody(addClaimsSchema) },
  responses: { ...answer("All of the topic's claims", claimsSchema), ...errors(400, 401, 404) },
});

const remove = createRoute({
  method: "delete",
  path: claimPath,
  request: { params: claimParams },
  responses: { 204: { description: "Removed" }, ...errors(400, 401, 404) },
});

const verify = createRoute({
  method: "post",
  path: `${claimPath}/verify`,
  description:
    "Asks a fresh agent that can only read to check the claim. Without one, only the cited lines are compared with Git.",
  request: { params: claimParams },
  responses: {
    ...answer("The checked claim", claimChecksSchema),
    ...errors(400, 401, 404, 409),
  },
});

const recheck = createRoute({
  method: "post",
  path: "/topics/{topicId}/claims/recheck",
  request: { params: topicParams, body: jsonBody(recheckSchema) },
  responses: {
    ...answer("The claims that were checked again", claimChecksSchema),
    ...errors(400, 401, 404, 409),
  },
});

const saveDecision = createRoute({
  method: "put",
  path: `${claimPath}/decision`,
  request: { params: claimParams, body: jsonBody(decideSchema) },
  responses: { ...answer("The claim", claimSchema), ...errors(400, 401, 404) },
});

const removeDecision = createRoute({
  method: "delete",
  path: `${claimPath}/decision`,
  request: { params: claimParams },
  responses: { ...answer("The claim", claimSchema), ...errors(400, 401, 404) },
});

export const claimRoutes = daemonRoutes()
  .openapi(add, (context) => {
    const { topicId } = context.req.valid("param");
    const { claims } = context.req.valid("json");
    const all = addClaims(context.env, topicId, claims);
    if (!context.env.store.topic(topicId).draft) groupInBackground(context.env, topicId);
    return context.json({ claims: all }, 200);
  })
  .openapi(remove, (context) => {
    const { topicId, claimId } = context.req.valid("param");
    removeClaim(context.env, topicId, claimId);
    return context.body(null, 204);
  })
  .openapi(verify, async (context) => {
    const { topicId, claimId } = context.req.valid("param");
    return context.json({ results: [await verifyClaim(context.env, topicId, claimId)] }, 200);
  })
  .openapi(recheck, async (context) => {
    const { topicId } = context.req.valid("param");
    const { claimIds } = context.req.valid("json");
    return context.json({ results: await recheckClaims(context.env, topicId, claimIds) }, 200);
  })
  .openapi(saveDecision, (context) => {
    const { topicId, claimId } = context.req.valid("param");
    return context.json(decide(context.env, topicId, claimId, context.req.valid("json")), 200);
  })
  .openapi(removeDecision, (context) => {
    const { topicId, claimId } = context.req.valid("param");
    return context.json(undecide(context.env, topicId, claimId), 200);
  });
