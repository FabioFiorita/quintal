import { createRoute, z } from "@hono/zod-openapi";
import { clipParams, clipTypes, keptClipHeaders } from "@porcelain/contracts";
import { CloudError } from "../../../errors.ts";
import { computerRoutes, errors } from "../../access/routes/shared.ts";

const video = { schema: z.string().openapi({ format: "binary" }) };

const keep = createRoute({
  method: "put",
  path: "/computer/clips/{clip}",
  description: "Keeps a video for a day, because Cloudflare doesn't let one pass through a tunnel.",
  request: {
    params: clipParams,
    headers: keptClipHeaders,
    body: { required: true, content: Object.fromEntries(clipTypes.map((type) => [type, video])) },
  },
  responses: { 204: { description: "Kept" }, ...errors(400, 401) },
});

export const keepClipRoute = computerRoutes().openapi(keep, async (context) => {
  const { computers, clips } = context.env;
  const { computer } = await computers.withSecret(context.var.secretHash);
  const { clip } = context.req.valid("param");
  const { "content-type": type, "clip-key": key } = context.req.valid("header");
  const { body } = context.req.raw;
  if (!body) throw new CloudError("invalid_input");
  await clips.keep(`${computer.id}/${clip}`, body, type, key);
  return context.body(null, 204);
});
