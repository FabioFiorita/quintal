import {
  addAttachmentQuerySchema,
  attachmentSchema,
  attachmentTypeSchema,
  type ApiErrorCode,
} from "@tastik/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { createMiddleware } from "hono/factory";
import { deviceIdSchema } from "@quintal/api/contracts";
import { guardedRoutes, validatedRoutes } from "@quintal/api/server";
import {
  attachmentParams,
  attachmentsContext,
  declaredSize,
  errorResponses,
  listGuards,
  requireListChange,
  type ListsEnv,
} from "../../lists/routes/shared.ts";
import { addAttachment } from "../domain.ts";

const route = createRoute({
  method: "put",
  path: "/lists/{listId}/items/{itemId}/attachments/{attachmentId}",
  request: {
    params: attachmentParams.extend({
      attachmentId: deviceIdSchema.describe(
        "Made by the device, so sending the same file twice returns the attachment made first.",
      ),
    }),
    query: addAttachmentQuerySchema,
    body: {
      required: true,
      description:
        "The file's bytes, with its media type as Content-Type and its size as Content-Length. Sending the same id again returns the attachment made first.",
      content: { "application/octet-stream": { schema: z.string().openapi({ format: "binary" }) } },
    },
  },
  responses: {
    201: {
      description: "The file is stored on the item",
      content: { "application/json": { schema: attachmentSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    409: errorResponses[409],
    413: errorResponses[413],
    429: errorResponses[429],
  },
});

const requireDeclaredSize = createMiddleware<ListsEnv>(async (context, next) => {
  declaredSize(context.req.header("content-length"));
  await next();
});

export const addAttachmentRoute = guardedRoutes(validatedRoutes<ListsEnv, ApiErrorCode>(), [
  requireDeclaredSize,
  ...listGuards,
  requireListChange("paid"),
]).openapi(route, async (context) => {
  const { listId, itemId, attachmentId } = context.req.valid("param");
  const { name } = context.req.valid("query");
  const input = {
    id: attachmentId,
    name,
    type: attachmentTypeSchema.parse(context.req.header("content-type")),
    size: declaredSize(context.req.header("content-length")),
  };
  const body = context.req.raw.body ?? new ArrayBuffer(0);
  return context.json(
    await addAttachment(attachmentsContext(context), listId, itemId, input, body),
    201,
  );
});
