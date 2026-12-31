import { appEventSchemas } from "@quintal/phone/app/events";
import { z } from "zod";

export const eventSchemas = {
  ...appEventSchemas([
    "reviews",
    "review",
    "proof",
    "comment",
    "labels",
    "ask",
    "samples",
    "sampled-file",
  ]),
  review_approved: z.object({}),
  comment_sent: z.object({}),
  review_asked: z.object({}),
};
