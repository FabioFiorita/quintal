import { z } from "zod";
import { citationSchema } from "../claims/schemas.ts";
import { commitShaSchema, longTextSchema, timestampSchema } from "../shared.ts";
import { checkerProblems, checkers, historyModes } from "../values.pure.ts";

export const askHistorySchema = z.object({
  mode: z.enum(historyModes),
  question: z.string().trim().min(3).max(2000),
});

const markSchema = z
  .string()
  .max(40)
  .describe("Where the answer writes [[mark]], this citation backs the sentence.");

const historyCitationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("commit"),
    mark: markSchema,
    sha: commitShaSchema,
    subject: z.string(),
    author: z.string(),
    authoredAt: z.string(),
    note: longTextSchema,
  }),
  citationSchema.extend({ kind: z.literal("file"), mark: markSchema }),
]);

export const historyAnswerSchema = askHistorySchema.extend({
  id: z.uuid(),
  topicId: z.uuid(),
  headSha: commitShaSchema,
  answer: z
    .object({
      how: z.array(longTextSchema),
      why: z.array(longTextSchema),
      unknown: z.array(longTextSchema).describe("What neither the code nor its history says."),
    })
    .nullable()
    .describe("Null when no agent answered. The citations are then the commits Git found."),
  citations: z.array(historyCitationSchema),
  answeredBy: z.enum(checkers).nullable(),
  problem: z.enum(checkerProblems).nullable(),
  askedAt: timestampSchema,
});

export const historySchema = z.object({ history: z.array(historyAnswerSchema) });

export type AskHistory = z.infer<typeof askHistorySchema>;
export type HistoryCitation = z.infer<typeof historyCitationSchema>;
export type HistoryAnswer = z.infer<typeof historyAnswerSchema>;
