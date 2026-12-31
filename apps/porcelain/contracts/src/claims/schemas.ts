import { z } from "zod";
import { silentAccountSchema } from "../projects/schemas.ts";
import {
  commitShaSchema,
  keySchema,
  longTextSchema,
  nameSchema,
  repoFileSchema,
  timestampSchema,
} from "../shared.ts";
import { checkerProblems, checkers, claimStatuses, decisionChoices } from "../values.pure.ts";

export const lineRangeSchema = z.object({
  path: repoFileSchema,
  startLine: z.int().min(1),
  endLine: z.int().min(1),
});

const citationSchema = lineRangeSchema.extend({
  excerpt: longTextSchema.default(""),
  note: longTextSchema.default(""),
});

export const decideSchema = z.object({
  choice: z.enum(decisionChoices),
  note: longTextSchema.default(""),
  headSha: commitShaSchema.describe("The topic's head as the person saw it."),
});

const decisionSchema = decideSchema.extend({
  decidedAt: timestampSchema,
  outdated: z
    .boolean()
    .default(false)
    .describe(
      "True when a cited file changed after an approval. It's never sent, and has to be given again.",
    ),
  releasedAt: timestampSchema
    .optional()
    .describe("When the person pressed Send, so an agent that checks finds it."),
  sentToAgentAt: timestampSchema.optional(),
});

const newClaimSchema = z.object({
  id: keySchema.optional(),
  title: nameSchema,
  statement: longTextSchema.min(1),
  citations: z.array(citationSchema).max(50).default([]),
  sortOrder: z.int().optional(),
});

export const addClaimsSchema = z.object({ claims: z.array(newClaimSchema).min(1).max(200) });

export const claimSchema = newClaimSchema.required({ id: true, sortOrder: true }).extend({
  topicId: z.uuid(),
  status: z.enum(claimStatuses),
  verdictNote: longTextSchema,
  checkedAt: timestampSchema.nullable(),
  checkedHeadSha: commitShaSchema.nullable(),
  decision: decisionSchema.optional(),
});

export const claimsSchema = z.object({ claims: z.array(claimSchema) });

export const recheckSchema = z.object({
  claimIds: z.array(keySchema).max(200).optional().describe("Every stale claim when absent."),
});

const claimCheckSchema = z.object({
  claim: claimSchema,
  checkedBy: z
    .enum(checkers)
    .nullable()
    .describe("Null when no agent answered, so only the cited lines were compared with Git."),
  problem: z.enum(checkerProblems).nullable(),
  silentAccount: silentAccountSchema,
});

export const claimChecksSchema = z.object({ results: z.array(claimCheckSchema) });

export type LineRange = z.infer<typeof lineRangeSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type NewClaim = z.infer<typeof newClaimSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type ClaimCheck = z.infer<typeof claimCheckSchema>;
export type Decide = z.infer<typeof decideSchema>;
export type CheckerProblem = (typeof checkerProblems)[number];
export type Checker = (typeof checkers)[number];
