import { z } from "zod";
import { commitShaSchema, keySchema, nameSchema, refSchema, timestampSchema } from "../shared.ts";
import { agentTargetSchema, pullRequestUrlSchema } from "../topics/schemas.ts";
import { agentKinds, deliveryProblems, deliveryStatuses } from "../values.pure.ts";

export const sendToAgentSchema = z.object({
  commentIds: z
    .array(keySchema)
    .max(200)
    .optional()
    .describe("Everything the agent hasn't got yet, decisions too, when absent."),
});

export const deliverySchema = z.object({
  id: z.uuid(),
  topicId: z.uuid(),
  deliveredVia: z.enum(agentKinds),
  status: z.enum(deliveryStatuses),
  problem: z
    .enum(deliveryProblems)
    .optional()
    .describe("needs_approval: the agent's own session asks the person before it reads this."),
  copyText: z.string().describe("The whole message, so a person can always paste it themselves."),
  asksAt: commitShaSchema
    .optional()
    .describe(
      "Set when it asks the agent to write or update the review, with the change's commit then.",
    ),
  createdAt: timestampSchema,
  deliveredAt: timestampSchema.nullable(),
});

export const deliveriesSchema = z.object({ deliveries: z.array(deliverySchema) });

const builderSchema = z.object({
  agent: agentTargetSchema,
  title: z.string(),
  updatedAt: timestampSchema,
});

const unreviewedChangeSchema = z.object({
  branch: refSchema,
  title: nameSchema,
  worktreePath: z.string().nullable(),
  prNumber: z.int().positive().nullable(),
  prUrl: pullRequestUrlSchema.nullable(),
  baseRef: refSchema.nullable().describe("What the pull request goes into. Null without one."),
  draft: z.boolean(),
  createdAt: timestampSchema.describe("When the pull request was opened, or its last commit."),
  builders: z
    .array(builderSchema)
    .describe("Threads that worked on it, the latest first. Empty when nobody knows one."),
});

export const unreviewedSchema = z.object({
  changes: z.array(unreviewedChangeSchema).describe("Newest first."),
  askedGitHub: z.boolean().describe("False when GitHub's own command didn't answer."),
});

export const askForReviewSchema = z.object({
  branch: refSchema,
  threadId: agentTargetSchema.shape.threadId.describe(
    "One of the change's threads. Without it, the message only comes back as text.",
  ),
});

export type Builder = z.infer<typeof builderSchema>;
export type UnreviewedChange = z.infer<typeof unreviewedChangeSchema>;
export type Unreviewed = z.infer<typeof unreviewedSchema>;
export type AskForReview = z.infer<typeof askForReviewSchema>;
export type SendToAgent = z.infer<typeof sendToAgentSchema>;
export type Delivery = z.infer<typeof deliverySchema>;
