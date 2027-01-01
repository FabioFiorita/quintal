import { z } from "zod";
import {
  commitShaSchema,
  keySchema,
  longTextSchema,
  nameSchema,
  timestampSchema,
} from "../shared.ts";
import { evidenceKinds } from "../values.pure.ts";

const evidenceMediaSchema = z.object({
  path: z
    .string()
    .min(1)
    .describe(
      "The file on the computer when it is added, and its name among the review's files after.",
    ),
  posterPath: z.string().min(1).optional(),
  look: z.string().max(100).optional().describe("Such as phone, desktop or dark."),
  label: z.string().max(200).optional(),
});

const newEvidenceSchema = z.object({
  id: keySchema.optional(),
  groupTitle: z.string().max(200).default(""),
  kind: z.enum(evidenceKinds),
  title: nameSchema,
  caption: longTextSchema.default(""),
  note: longTextSchema.default(""),
  before: evidenceMediaSchema.optional(),
  after: evidenceMediaSchema.optional(),
  metric: z
    .object({
      before: z.string().max(100),
      after: z.string().max(100),
      delta: z.string().max(100),
      unit: z.string().max(40).optional(),
    })
    .optional(),
  claimId: keySchema
    .optional()
    .describe("The claim it shows, so the apps put it beside that claim's change."),
  sortOrder: z.int().optional(),
});

export const addEvidenceSchema = z.object({
  evidence: z
    .array(
      newEvidenceSchema.refine(
        ({ kind, before, after, metric }) =>
          kind === "metric" ? metric !== undefined : (before ?? after) !== undefined,
        { error: "A metric needs its numbers. A video or picture needs a before or an after." },
      ),
    )
    .min(1)
    .max(200),
});

export const evidenceSchema = newEvidenceSchema.required({ id: true, sortOrder: true }).extend({
  topicId: z.uuid(),
  headSha: commitShaSchema
    .nullable()
    .default(null)
    .describe("The topic's head when it was added, so older proof can say so."),
  addedAt: timestampSchema.nullable().default(null),
});

export const evidenceListSchema = z.object({ evidence: z.array(evidenceSchema) });

export type NewEvidence = z.infer<typeof newEvidenceSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
