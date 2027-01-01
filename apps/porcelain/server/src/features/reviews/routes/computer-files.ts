import { createRoute, z } from "@hono/zod-openapi";
import { fileNameSchema } from "@porcelain/contracts";
import { CloudError } from "../../../errors.ts";
import { computerRoutes, errors } from "../../../http/routes.ts";

const lend = createRoute({
  method: "put",
  path: "/computer/topics/{topicId}/files",
  description:
    "Takes a copy of a picture, a video or a page's file, to show it. The bucket deletes it within two days.",
  request: {
    params: z.object({ topicId: z.uuid() }),
    query: z.object({ name: fileNameSchema }),
    headers: z.object({
      "content-type": z.string().min(1).max(100),
      "content-length": z.coerce.number().int().min(0),
    }),
  },
  responses: { 204: { description: "Taken" }, ...errors(400, 401, 413) },
});

export const computerFilesRoute = computerRoutes().openapi(
  lend,
  async ({ env, var: known, req, body }) => {
    const { computer } = await env.computers.withSecret(known.secretHash);
    const { "content-type": type, "content-length": size } = req.valid("header");
    const file = req.raw.body;
    if (!file) throw new CloudError("invalid_input");
    const place = { computerId: computer.id, topicId: req.valid("param").topicId };
    await env.files.take(place, req.valid("query").name, { type, size, body: file });
    return body(null, 204);
  },
);
