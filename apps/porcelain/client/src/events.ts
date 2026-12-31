import { z } from "zod";

export const reviewWorkEventSchemas = {
  review_approved: z.object({}),
  comment_sent: z.object({}),
  review_asked: z.object({}),
};

export type ReviewWork = keyof typeof reviewWorkEventSchemas;
