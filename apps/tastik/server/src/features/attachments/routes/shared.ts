import { z } from "@hono/zod-openapi";

export const attachmentParams = z.object({
  listId: z.string(),
  itemId: z.string(),
  attachmentId: z.string(),
});

export function fileHeaders(type: string, size: number) {
  return {
    "content-type": type,
    "content-length": String(size),
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox; default-src 'none'",
    "cache-control": "private, max-age=31536000, immutable",
  };
}
