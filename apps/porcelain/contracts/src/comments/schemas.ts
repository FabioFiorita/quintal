import { z } from "zod";
import {
  commitShaSchema,
  keySchema,
  longTextSchema,
  nameSchema,
  repoFileSchema,
  timestampSchema,
} from "../shared.ts";
import { lineRangeSchema } from "../claims/schemas.ts";
import { changeSides, commentWriters, explainerKinds } from "../values.pure.ts";

const shareSchema = z.number().min(0).max(1);

const commentedGroupSchema = z.object({
  title: z.string().max(1024).describe("Empty for the changed files that no group has."),
  summary: z.string().max(500),
  files: z.array(repoFileSchema).max(20_000),
});

export const commentTargetSchema = z.discriminatedUnion("on", [
  z.object({
    on: z.literal("topic"),
    commit: commitShaSchema
      .optional()
      .describe("One commit, such as one the briefing opens. Absent for the whole change."),
    path: repoFileSchema.optional().describe("One whole file of the change."),
    group: commentedGroupSchema
      .optional()
      .describe(
        "One group of the change, as the person saw it, because the agent can write the groups again. An app that doesn't know groups shows the comment under the whole change.",
      ),
  }),
  lineRangeSchema.extend({
    on: z.literal("lines"),
    side: z
      .enum(changeSides)
      .default("after")
      .describe("before is the base, so removed lines can be commented on under their old path."),
    excerpt: longTextSchema
      .default("")
      .describe("What the lines say. The daemon reads them when it's empty."),
    earlier: z
      .literal(true)
      .optional()
      .describe(
        "The excerpt is from the text the person read before, and a later edit removed it. The numbers say where it stood in the file as it is now.",
      ),
  }),
  z.object({
    on: z.literal("evidence"),
    evidenceId: keySchema,
    side: z.enum(changeSides).optional(),
    point: z
      .object({ x: shareSchema, y: shareSchema })
      .optional()
      .describe("Where in the picture, as shares of its width and height from the top left."),
    seconds: z.number().min(0).optional().describe("Where in the video."),
  }),
  z.object({
    on: z.literal("brief"),
    kind: z.enum(explainerKinds).default("explainer"),
    quote: longTextSchema.trim().min(1).describe("The words the person selected."),
  }),
]);

const wordsSchema = longTextSchema.trim();

const commentMessageSchema = z.object({
  by: z.enum(commentWriters),
  body: wordsSchema,
  writtenAt: timestampSchema,
  sentAt: timestampSchema.optional().describe("When the person pressed Send."),
  receivedAt: timestampSchema
    .optional()
    .describe("When the agent got it. A sent message without it waits for the agent to check."),
});

const choicesSchema = z.array(nameSchema).min(2).max(4);

export const commentSchema = z.object({
  id: keySchema,
  topicId: z.uuid(),
  target: commentTargetSchema,
  headSha: commitShaSchema.describe("The topic's head when the comment was written."),
  fingerprint: z
    .string()
    .optional()
    .describe("Names the change to its file when the person last wrote here."),
  messages: z.array(commentMessageSchema),
  choices: choicesSchema
    .optional()
    .describe("The answers to press. Only on a question that the agent asked."),
  recommended: nameSchema.optional().describe("The choice the agent would take."),
  done: z.boolean(),
  doneBy: z
    .enum(commentWriters)
    .optional()
    .describe("Only the person's word settles a comment. The agent's still waits to be read."),
  unseen: z
    .boolean()
    .optional()
    .describe("The agent answered, and the person hasn't had the answer on a screen yet."),
  approves: commitShaSchema
    .optional()
    .describe(
      "The person's yes to the whole change, as it was at this commit. Its first message says so, and the rest is the agent's answer and what follows.",
    ),
  alert: z
    .object({ why: z.string().max(600).describe("How the agent that found it knows.") })
    .optional()
    .describe(
      "Another agent found this in the change. Porcelain wrote the first message from it, and the agent that built the change answers before the person decides.",
    ),
  createdAt: timestampSchema,
});

export const approveSchema = z.object({
  headSha: commitShaSchema.describe(
    "The commit on the person's screen. An approval of any other than the latest is refused as change_moved.",
  ),
});

export const addCommentSchema = z.object({
  target: commentTargetSchema,
  body: wordsSchema.min(1),
});

export const askReviewerSchema = z
  .object({
    question: wordsSchema.min(1),
    choices: choicesSchema,
    recommended: nameSchema,
    at: lineRangeSchema
      .optional()
      .describe("The lines the question is about, in the file as it is now."),
  })
  .refine(({ choices, recommended }) => choices.includes(recommended), {
    error: "Recommend one of the answers.",
  });

export const changeCommentSchema = z.object({
  body: wordsSchema
    .min(1)
    .optional()
    .describe("Rewrites what the agent hasn't got yet, or else follows up and opens it again."),
  done: z.boolean().optional(),
  seen: z.literal(true).optional().describe("The person has the agent's answer on a screen."),
});

export const replyToCommentSchema = z
  .object({ body: wordsSchema.default(""), done: z.boolean().default(false) })
  .refine(({ body, done }) => done || body !== "", { error: "Write a reply or mark it done." });

export const reviewTextSchema = z.object({
  text: z.string().describe("Everything the person sent that waits for the agent. Can be empty."),
});

export type CommentTarget = z.infer<typeof commentTargetSchema>;
export type CommentMessage = z.infer<typeof commentMessageSchema>;
export type Comment = z.infer<typeof commentSchema>;
export type Approve = z.infer<typeof approveSchema>;
export type AddComment = z.infer<typeof addCommentSchema>;
export type AskReviewer = z.infer<typeof askReviewerSchema>;
export type ChangeComment = z.infer<typeof changeCommentSchema>;
export type ReplyToComment = z.infer<typeof replyToCommentSchema>;
