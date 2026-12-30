import { createRoute, z } from "@hono/zod-openapi";
import { fileNameSchema, removeFilesSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { CloudError } from "../../../errors.ts";
import { computerRoutes, errors } from "../../access/routes/shared.ts";
import { ownerWith } from "./shared.ts";

const params = z.object({ topicId: z.uuid() });

const keep = createRoute({
  method: "put",
  path: "/computer/topics/{topicId}/files",
  description: "Keeps a picture, a video or a page's file for as long as its review.",
  request: {
    params,
    query: z.object({ name: fileNameSchema }),
    headers: z.object({
      "content-type": z.string().min(1).max(100),
      "content-length": z.coerce.number().int().min(0),
    }),
  },
  responses: { 204: { description: "Kept" }, ...errors(400, 401, 404, 409, 413) },
});

const remove = createRoute({
  method: "post",
  path: "/computer/topics/{topicId}/files/remove",
  request: { params, body: jsonBody(removeFilesSchema) },
  responses: { 204: { description: "Gone" }, ...errors(400, 401, 404) },
});

export const computerFilesRoutes = computerRoutes()
  .openapi(keep, async ({ env, var: known, req, body }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    const { "content-type": type, "content-length": size } = req.valid("header");
    const file = req.raw.body;
    if (!file) throw new CloudError("invalid_input");
    const { name } = req.valid("query");
    await env.reviews.keepFile(owner, req.valid("param").topicId, { name, type, size, body: file });
    return body(null, 204);
  })
  .openapi(remove, async ({ env, var: known, req, body }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    await env.reviews.removeFiles(owner, req.valid("param").topicId, req.valid("json").names);
    return body(null, 204);
  });
