import { z } from "zod";

export const timestampSchema = z.iso.datetime();

export const commitShaSchema = z.string().regex(/^[0-9a-f]{7,64}$/);

export const keySchema = z
  .string()
  .max(100)
  .regex(/^[a-z0-9][a-z0-9._-]*$/i)
  .describe("Chosen by the builder, so adding the same thing again updates it.");

export const repoFileSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Relative to the root of the worktree.");

export const refSchema = z
  .string()
  .max(255)
  .regex(/^[^-\s][^\s]*$/);

export const nameSchema = z.string().trim().min(1).max(200);

export const longTextSchema = z.string().max(20_000);

const sentenceSchema = z.string().trim().max(240);

export const storySchema = z.object({
  why: sentenceSchema.describe("One plain sentence: what was wrong or missing."),
  now: sentenceSchema.describe("One plain sentence: what is different for the people who use it."),
});

export type Story = z.infer<typeof storySchema>;
