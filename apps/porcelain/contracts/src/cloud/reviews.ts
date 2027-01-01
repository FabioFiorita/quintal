import { z } from "zod";
import { pushDataSchema } from "../notifications/schemas.ts";
import { nameSchema, timestampSchema } from "../shared.ts";
import { topicVersionSchema } from "../topics/schemas.ts";

export const fileNameSchema = z
  .string()
  .min(1)
  .max(700)
  .describe("Its place in the review, such as a page's folder and the file in it.");

export const lendFileSchema = z.object({ name: fileNameSchema });

export const passedOnSchema = z.object({
  status: z.int().min(200).max(599),
  body: z.unknown(),
});

const daysSchema = z.int().min(0).max(365).nullable();

export const reviewSettingsSchema = z.object({
  archiveAfterDays: daysSchema.describe(
    "Days without a change before a merged review is archived. Null for never.",
  ),
  deleteAfterDays: daysSchema.describe(
    "Days in the archive before a merged review is deleted. Null for never.",
  ),
});

export const newsSchema = z.object({
  projects: z.array(z.object({ projectId: z.uuid(), changedAt: timestampSchema })),
  topics: z.array(topicVersionSchema),
});

export const computerNewsSchema = newsSchema.extend({
  machineId: z.uuid().describe("Stays the same when the computer is linked again."),
  waiting: z
    .array(pushDataSchema.extend({ title: nameSchema }))
    .describe("What waits for the person since the last time. Told to their phones and not kept."),
});

export type ReviewSettings = z.infer<typeof reviewSettingsSchema>;
export type News = z.infer<typeof newsSchema>;
export type ComputerNews = z.infer<typeof computerNewsSchema>;
