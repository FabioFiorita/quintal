import { z } from "zod";
import { lineRangeSchema } from "../claims/schemas.ts";
import {
  commitShaSchema,
  keySchema,
  longTextSchema,
  repoFileSchema,
  timestampSchema,
} from "../shared.ts";
import { checkerProblems, checkers } from "../values.pure.ts";

export const conversationSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  startedAt: timestampSchema,
});

const lookingAtSchema = z.object({
  path: repoFileSchema.optional(),
  startLine: z.int().min(1).optional(),
  endLine: z.int().min(1).optional(),
  commit: commitShaSchema.optional(),
  claimId: keySchema.optional(),
});

const askedFromSchema = z.object({
  topicId: z
    .uuid()
    .optional()
    .describe("The review it is asked from. Absent when it is about the project."),
  lookingAt: lookingAtSchema.default({}).describe("What the person has open beside the question."),
});

export const askSchema = askedFromSchema.extend({
  question: z.string().trim().min(2).max(2000),
});

const noteSchema = z.string().max(300);

const placeSchema = lineRangeSchema.extend({
  note: noteSchema,
  excerpt: longTextSchema.describe("What the lines said when the question was answered."),
});

const answeredCommitSchema = z.object({
  sha: commitShaSchema,
  subject: z.string(),
  authoredAt: z.string(),
  note: noteSchema,
});

export const questionSchema = askedFromSchema.extend({
  id: z.uuid(),
  conversationId: z.uuid(),
  question: z.string(),
  askedAt: timestampSchema,
  headSha: commitShaSchema.describe("The commit it was answered from."),
  answer: longTextSchema.nullable(),
  places: z.array(placeSchema).describe("Git lists every file, and the lines say the excerpt."),
  commits: z.array(answeredCommitSchema),
  answeredBy: z.enum(checkers).nullable(),
  problem: z.enum(checkerProblems).nullable(),
});

const shownQuestionSchema = questionSchema.extend({
  places: z.array(
    placeSchema.extend({
      foundIn: z
        .enum(["now", "answered"])
        .nullable()
        .describe(
          "Whether the code being shown has the lines, or only the commit it was answered from. Null when neither does.",
        ),
    }),
  ),
  working: z.boolean().describe("An agent is looking for the answer now."),
});

export const shownConversationSchema = z.object({
  conversation: conversationSchema.nullable().describe("Null until something is asked."),
  questions: z.array(shownQuestionSchema).describe("Oldest first."),
});

export type Conversation = z.infer<typeof conversationSchema>;
export type LookingAt = z.infer<typeof lookingAtSchema>;
export type Ask = z.infer<typeof askSchema>;
export type Question = z.infer<typeof questionSchema>;
export type ShownQuestion = z.infer<typeof shownQuestionSchema>;
export type ShownConversation = z.infer<typeof shownConversationSchema>;
