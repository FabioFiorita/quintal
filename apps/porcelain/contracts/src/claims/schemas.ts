import { z } from "zod";
import { keySchema, longTextSchema, nameSchema, repoFileSchema } from "../shared.ts";
import { checkerProblems, checkers } from "../values.pure.ts";

export const lineRangeSchema = z.object({
  path: repoFileSchema,
  startLine: z.int().min(1),
  endLine: z.int().min(1),
});

const citationSchema = lineRangeSchema.extend({
  excerpt: longTextSchema.default(""),
  note: longTextSchema.default(""),
});

const newClaimSchema = z.object({
  id: keySchema.optional(),
  title: nameSchema,
  statement: longTextSchema.min(1),
  citations: z.array(citationSchema).max(50).default([]),
  sortOrder: z.int().optional(),
});

export const addClaimsSchema = z.object({ claims: z.array(newClaimSchema).min(1).max(200) });

export const claimSchema = newClaimSchema
  .required({ id: true, sortOrder: true })
  .extend({ topicId: z.uuid() });

export const claimsSchema = z.object({ claims: z.array(claimSchema) });

export type LineRange = z.infer<typeof lineRangeSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type NewClaim = z.infer<typeof newClaimSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type CheckerProblem = (typeof checkerProblems)[number];
export type Checker = (typeof checkers)[number];
