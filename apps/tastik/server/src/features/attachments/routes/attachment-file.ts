import { createRoute, z } from "@hono/zod-openapi";
import {
  attachmentParams,
  attachmentsContext,
  errorResponses,
  listRoutes,
} from "../../lists/routes/shared.ts";
import { attachmentFile } from "../domain.ts";

const route = createRoute({
  method: "get",
  path: "/lists/{listId}/items/{itemId}/attachments/{attachmentId}/file",
  request: { params: attachmentParams },
  responses: {
    200: {
      description:
        "The file's bytes, always as a download: it never runs or renders on the app's own origin.",
      content: { "application/octet-stream": { schema: z.string().openapi({ format: "binary" }) } },
    },
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
  },
});

function rfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function downloadHeaders(attachment: { name: string; type: string; size: number }) {
  const fallback = attachment.name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return {
    "content-type": attachment.type,
    "content-length": String(attachment.size),
    "content-disposition": `attachment; filename="${fallback}"; filename*=UTF-8''${rfc5987(attachment.name)}`,
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox; default-src 'none'",
    "cache-control": "private, max-age=31536000, immutable",
  };
}

export const attachmentFileRoute = listRoutes().openapi(route, async (context) => {
  const { listId, itemId, attachmentId } = context.req.valid("param");
  const { attachment, file } = await attachmentFile(
    await attachmentsContext(context),
    listId,
    itemId,
    attachmentId,
  );
  return context.body(file.body, 200, downloadHeaders({ ...attachment, size: file.size }));
});
