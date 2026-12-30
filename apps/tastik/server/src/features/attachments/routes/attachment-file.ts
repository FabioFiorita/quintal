import { createRoute, z } from "@hono/zod-openapi";
import { attachmentParams } from "./shared.ts";
import { attachmentsContext } from "../../../http/contexts.ts";
import { errors, listRoutes } from "../../../http/routes.ts";
import { attachmentFile } from "../domain.ts";
import { fileHeaders } from "./shared.ts";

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
    ...errors(401, 404),
  },
});

function rfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function asDownload(name: string) {
  const fallback = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${rfc5987(name)}`;
}

export const attachmentFileRoute = listRoutes().openapi(route, async (context) => {
  const { listId, itemId, attachmentId } = context.req.valid("param");
  const { attachment, file } = await attachmentFile(
    attachmentsContext(context),
    listId,
    itemId,
    attachmentId,
  );
  return context.body(file.body, 200, {
    ...fileHeaders(attachment.type, file.size),
    "content-disposition": asDownload(attachment.name),
  });
});
