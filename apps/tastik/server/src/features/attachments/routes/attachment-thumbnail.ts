import { createRoute, z } from "@hono/zod-openapi";
import { limits } from "@tastik/contracts";
import {
  attachmentParams,
  attachmentsContext,
  errorResponses,
  listRoutes,
} from "../../lists/routes/shared.ts";
import { attachmentThumbnail, thumbnailType } from "../domain.ts";
import { thumbnailSide } from "../thumbnails.ts";

const thumbnailMiB = limits.thumbnailBytes / 1024 / 1024;

const route = createRoute({
  method: "get",
  path: "/lists/{listId}/items/{itemId}/attachments/{attachmentId}/thumbnail",
  request: { params: attachmentParams },
  responses: {
    200: {
      description: `A ${thumbnailSide}×${thumbnailSide} WebP preview of an image of up to ${thumbnailMiB} MiB, made the first time it's asked for.`,
      content: { [thumbnailType]: { schema: z.string().openapi({ format: "binary" }) } },
    },
    401: errorResponses[401],
    404: {
      ...errorResponses[404],
      description: `The attachment doesn't exist for this account, or it has no preview: it isn't an image, it's larger than ${thumbnailMiB} MiB, or it couldn't be read as one`,
    },
  },
});

export const attachmentThumbnailRoute = listRoutes().openapi(route, async (context) => {
  const { listId, itemId, attachmentId } = context.req.valid("param");
  const thumbnail = await attachmentThumbnail(
    await attachmentsContext(context, "read"),
    listId,
    itemId,
    attachmentId,
  );
  return context.body(thumbnail.body, 200, {
    "content-type": thumbnailType,
    "content-length": String(thumbnail.size),
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox; default-src 'none'",
    "cache-control": "private, max-age=31536000, immutable",
  });
});
