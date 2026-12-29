import { z } from "zod";
import { commitShaSchema, repoFileSchema } from "../shared.ts";
import { checkerProblems } from "../values.pure.ts";

export const mostBreaks = 5;

const breakSchema = z.object({
  text: z.string().max(300).describe("What a person would meet, in one plain sentence."),
  path: repoFileSchema,
  line: z.int().min(1).describe("A line the change added, counted in the file as it is now."),
  becomes: z.string().max(1000).describe("What the line says while it is broken. Empty when gone."),
});

const triedBreakSchema = breakSchema.extend({
  noticed: z.boolean().describe("True when the tests failed with the line broken."),
});

export const pickBreaksSchema = z.object({
  command: z.string().min(1).max(2000).describe("The tests that will run against each break."),
});

export const pickedBreaksSchema = z.object({
  root: z.string().describe("The worktree the lines are in."),
  headSha: commitShaSchema,
  breaks: z.array(breakSchema).max(mostBreaks),
  problem: z.enum(checkerProblems).nullable(),
});

export const saveBreaksSchema = z.object({
  headSha: commitShaSchema.describe("The commit they were tried on. They count for no other."),
  breaks: z.array(triedBreakSchema).min(1).max(mostBreaks),
});

export const triedBreaksSchema = saveBreaksSchema.shape.breaks;

export type Break = z.infer<typeof breakSchema>;
export type TriedBreak = z.infer<typeof triedBreakSchema>;
export type PickedBreaks = z.infer<typeof pickedBreaksSchema>;
export type SaveBreaks = z.infer<typeof saveBreaksSchema>;
