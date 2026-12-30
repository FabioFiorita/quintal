import { z } from "zod";
import { projectSchema } from "../projects/schemas.ts";
import { projectSamplesSchema } from "../samples/schemas.ts";
import { timestampSchema } from "../shared.ts";
import { listedSchema, topicSchema, topicVersionSchema } from "../topics/schemas.ts";
import { reviewParts } from "../values.pure.ts";

const partNameSchema = z.object({
  part: z.enum(reviewParts),
  id: z.string().min(1).max(1200),
});

const partSchema = partNameSchema.extend({
  position: z.int(),
  record: z.record(z.string(), z.unknown()),
});

export const keepTopicSchema = z.object({
  topic: topicSchema,
  listed: listedSchema.describe("What the list says about it, counted by the computer."),
  saved: z.array(partSchema).describe("Only the parts that changed."),
  removed: z.array(partNameSchema),
});

export const topicPartsSchema = z.object({ parts: z.array(partSchema) });

export const keptReviewsSchema = z.object({
  projects: z.array(projectSchema),
  samples: z.array(projectSamplesSchema.extend({ projectId: z.uuid() })).describe("Newest first."),
  topics: z.array(topicSchema).describe("Newest first."),
});

export const introduceComputerSchema = z.object({
  machineId: z.uuid().describe("Stays the same when the computer is linked again."),
});

export const fileNameSchema = z
  .string()
  .min(1)
  .max(700)
  .describe("Its place in the review, such as a page's folder and the file in it.");

export const removeFilesSchema = z.object({ names: z.array(fileNameSchema).min(1).max(1000) });

const daysSchema = z.int().min(1).max(365).nullable().describe("Null for never.");

export const reviewSettingsSchema = z.object({
  archiveAfterDays: daysSchema.describe("Days without a change before a review is archived."),
  deleteAfterDays: daysSchema.describe("Days in the archive before a review is deleted."),
  archiveMerged: z.boolean().describe("Archive a review once its change is merged."),
});

export const newsSchema = z.object({
  projects: z.array(z.object({ projectId: z.uuid(), changedAt: timestampSchema })),
  topics: z.array(topicVersionSchema),
});

export type ReviewPart = z.infer<typeof partSchema>;
export type KeepTopic = z.infer<typeof keepTopicSchema>;
export type KeptReviews = z.infer<typeof keptReviewsSchema>;
export type ReviewSettings = z.infer<typeof reviewSettingsSchema>;
export type News = z.infer<typeof newsSchema>;
