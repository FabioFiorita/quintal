import { createRoute, z } from "@hono/zod-openapi";
import { attachmentSchema, attachmentTypeSchema } from "@tastik/contracts";
import { requireSubscription, subscriptionsContext } from "@quintal/subscriptions/server";
import { addAttachment } from "../../attachments/domain.ts";
import { ListsError } from "../../lists/domain.ts";
import {
  accountAttachmentsContext,
  accountListsContext,
  declaredSize,
  requireOwnerSubscription,
} from "../../lists/routes/shared.ts";
import { takeUploadLink, withoutAttribution } from "../domain.ts";
import { assistantErrorResponses, assistantRoutes, assistantsContext } from "./shared.ts";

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
    400: assistantErrorResponses[400],
    402: assistantErrorResponses[402],
    404: assistantErrorResponses[404],
    409: assistantErrorResponses[409],
    410: assistantErrorResponses[410],
    413: assistantErrorResponses[413],
    429: assistantErrorResponses[429],
    503: assistantErrorResponses[503],
  },
});

export const uploadFileRoute = assistantRoutes().openapi(route, async (context) => {
  const { token } = context.req.valid("param");
  const link = await takeUploadLink(assistantsContext(context.env), token, {
    type: attachmentTypeSchema.parse(context.req.header("content-type")),
    size: declaredSize(context.req.header("content-length")),
  });
  await requireSubscription(subscriptionsContext(context.env), link.accountId);
  await requireOwnerSubscription(
    context.env,
    accountListsContext(context.env, link.accountId),
    link.listId,
  );
  if (!(await context.env.allowChange(link.accountId))) throw new ListsError("too_many_changes");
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
