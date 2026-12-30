import { createRoute } from "@hono/zod-openapi";
import { addEvidenceSchema, evidenceListSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, evidenceParams, topicParams } from "../../routes.ts";
import { addEvidence, removeEvidence } from "./evidence.ts";

const add = createRoute({
  method: "post",
  path: "/topics/{topicId}/evidence",
  request: { params: topicParams, body: jsonBody(addEvidenceSchema) },
  responses: {
    ...answer("All of the topic's evidence", evidenceListSchema),
    ...errors(400, 401, 404, 409, 413),
  },
});

const remove = createRoute({
  method: "delete",
  path: "/topics/{topicId}/evidence/{evidenceId}",
  request: { params: evidenceParams },
  responses: { 204: { description: "Removed" }, ...errors(400, 401, 404) },
});

export const evidenceRoutes = daemonRoutes()
  .openapi(add, async (context) => {
    const { topicId } = context.req.valid("param");
    const { evidence } = context.req.valid("json");
    return context.json({ evidence: await addEvidence(context.env, topicId, evidence) }, 200);
  })
  .openapi(remove, async (context) => {
    const { topicId, evidenceId } = context.req.valid("param");
    await removeEvidence(context.env, topicId, evidenceId);
    return context.body(null, 204);
  });
