import { createRoute } from "@hono/zod-openapi";
import {
  attachmentParams,
  attachmentsContext,
  errors,
  listRoutes,
  requireListChange,
} from "../../lists/routes/shared.ts";
import { deleteAttachment } from "../domain.ts";

const route = createRoute({
  method: "delete",
  path: "/lists/{listId}/items/{itemId}/attachments/{attachmentId}",
  request: { params: attachmentParams },
  responses: {
    204: { description: "The attachment is gone for everyone; the stored file is removed later" },
    ...errors(401, 402, 404, 429, 503),
  },
});

export const deleteAttachmentRoute = listRoutes(requireListChange("paid")).openapi(
  route,
  async (context) => {
    const { listId, itemId, attachmentId } = context.req.valid("param");
    await deleteAttachment(attachmentsContext(context), listId, itemId, attachmentId);
    return context.body(null, 204);
  },
);
