import { createRoute, z } from "@hono/zod-openapi";
import { attachmentSchema, attachmentTypeSchema } from "@tastik/contracts";
import { addAttachment } from "../../attachments/domain.ts";
import { accountAttachmentsContext } from "../../../http/contexts.ts";
import { declaredSize } from "../../../http/routes.ts";
import { takeUploadLink, withoutAttribution } from "../domain.ts";
import {
  assistantErrors,
  assistantRoutes,
  assistantsContext,
  requireAssistantChange,
} from "./shared.ts";

const route = createRoute({
  method: "put",
  path: "/mcp/uploads/{token}",
  description:
    "Where an assistant sends a file it was given a link for. The link carries the permission, works once and expires 10 minutes after it was made.",
  request: {
    params: z.object({ token: z.string() }),
    body: {
      required: true,
      description: "The file's bytes, with the Content-Type and size the link was made for.",
      content: { "application/octet-stream": { schema: z.string().openapi({ format: "binary" }) } },
    },
  },
  responses: {
    201: {
      description: "The file is stored on the item",
      content: { "application/json": { schema: attachmentSchema.omit({ addedBy: true }) } },
    },
    ...assistantErrors(400, 402, 404, 409, 410, 413, 429, 503),
  },
});

export const uploadFileRoute = assistantRoutes().openapi(route, async (context) => {
  const { token } = context.req.valid("param");
  const link = await takeUploadLink(assistantsContext(context.env), token, {
    type: attachmentTypeSchema.parse(context.req.header("content-type")),
    size: declaredSize(context.req.header("content-length")),
  });
  await requireAssistantChange(context.env, link.accountId, link.listId);
  const attachment = await addAttachment(
    accountAttachmentsContext(context.env, link.accountId),
    link.listId,
    link.itemId,
    { id: crypto.randomUUID(), name: link.name, type: link.type, size: link.size },
    context.req.raw.body ?? new ArrayBuffer(0),
  );
  context.env.rooms.changed(link.listId);
  return context.json(withoutAttribution(attachment), 201);
});
