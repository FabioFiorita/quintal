import { z } from "zod";
import { claimSchema } from "../claims/schemas.ts";
import { commentSchema } from "../comments/schemas.ts";
import { evidenceSchema } from "../evidence/schemas.ts";
import { projectSchema } from "../projects/schemas.ts";
import {
  commitShaSchema,
  keySchema,
  longTextSchema,
  nameSchema,
  refSchema,
  storySchema,
  timestampSchema,
} from "../shared.ts";
import {
  agentKinds,
  cliAgents,
  claimStatuses,
  explainerKinds,
  explainerWriters,
  pullRequestStates,
  topicStatuses,
} from "../values.pure.ts";

const agentTargetSchema = z.object({
  kind: z.enum(agentKinds),
  runsIn: z
    .enum(cliAgents)
    .optional()
    .describe("Only with cli: where threadId is a session that can be woken."),
  threadId: z
    .string()
    .max(200)
    .regex(/^[a-z0-9][\w:.%-]*$/i)
    .optional(),
  label: z.string().max(200).optional(),
});

const labelsSchema = z.array(z.string().trim().min(1).max(40)).max(20);

const pullRequestUrlSchema = z.url({ protocol: /^https?$/ });

export const topicSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  slug: keySchema,
  title: nameSchema,
  summary: longTextSchema,
  story: storySchema
    .nullable()
    .default(null)
    .describe("Why the change exists and what it changes, from the agent that made it."),
  asked: longTextSchema
    .default("")
    .describe("What the person asked for, in their own words, to compare the change with."),
  after: z.uuid().nullable().default(null).describe("The review to read before this one."),
  draft: z
    .boolean()
    .default(false)
    .describe("Its agent is still changing it, so it doesn't wait for a review yet."),
  branch: refSchema.nullable().describe("Null while the worktree has no branch checked out."),
  baseRef: refSchema,
  worktreePath: z
    .string()
    .nullable()
    .describe("Null when the branch isn't checked out, so its files can be read but not changed."),
  checkedOutBranch: refSchema
    .nullable()
    .default(null)
    .describe(
      "What the worktree has checked out now. While it isn't the topic's branch, the topic is read from its own branch's commits and refuses every change.",
    ),
  prNumber: z.int().positive().nullable(),
  prUrl: pullRequestUrlSchema.nullable(),
  prTitle: z.string().max(500).nullable(),
  prState: z
    .enum(pullRequestStates)
    .nullable()
    .default(null)
    .describe("What GitHub said last. Null when nobody could ask it."),
  labels: labelsSchema.default([]).describe("The person's own words, to sort by."),
  status: z.enum(topicStatuses),
  agentTarget: agentTargetSchema,
  version: z
    .int()
    .min(1)
    .describe("Goes up by one with every change to the topic, so a reader knows what is newer."),
  headSha: commitShaSchema,
  archivedAt: timestampSchema
    .nullable()
    .default(null)
    .describe("When it left the list of reviews to work on. Everything in it stays as it was."),
  broughtBack: z
    .boolean()
    .default(false)
    .describe("The person took it out of the archive, so it stays until new commits or its merge."),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const archiveTopicSchema = z.object({ archived: z.boolean() });

export const labelTopicSchema = z.object({ labels: labelsSchema });

export const saveTopicSchema = topicSchema
  .pick({
    title: true,
    summary: true,
    baseRef: true,
    prNumber: true,
    prUrl: true,
    prTitle: true,
    status: true,
    agentTarget: true,
  })
  .partial()
  .extend({
    projectId: z.uuid(),
    slug: keySchema,
    story: storySchema.optional(),
    asked: longTextSchema.optional(),
    after: z.uuid().optional(),
    draft: z.boolean().optional(),
    branch: refSchema.optional(),
    worktreePath: z.string().min(1).optional(),
  });

export const explainerSchema = z.object({
  kind: z.enum(explainerKinds),
  title: nameSchema,
  entry: z.string().describe("Path of the page inside its folder."),
  assetDir: z.string().nullable().describe("The folder of its files, among the review's."),
  html: z.string().nullable().describe("The page itself when it has no file."),
  writtenBy: z
    .enum(explainerWriters)
    .nullable()
    .default(null)
    .describe(
      "builder is the agent that made the change. reader is one that only read it afterwards. Null when nobody said.",
    ),
  headSha: commitShaSchema
    .nullable()
    .default(null)
    .describe("The topic's head when the page was saved, so an older page can say so."),
  updatedAt: timestampSchema,
});

export const saveExplainerSchema = z
  .object({
    title: nameSchema.optional(),
    htmlPath: z.string().min(1).optional(),
    html: z.string().min(1).max(5_000_000).optional(),
    assetDir: z.string().min(1).optional().describe("The page's own folder when absent."),
    writtenBy: z.enum(explainerWriters).default("builder"),
  })
  .refine(({ html, htmlPath }) => (html === undefined) !== (htmlPath === undefined), {
    error: "Give the page as a file or as HTML, not both.",
  });

export const explainerSummarySchema = explainerSchema.pick({
  kind: true,
  title: true,
  entry: true,
  writtenBy: true,
  headSha: true,
  updatedAt: true,
});

const commentNewsSchema = z.object({
  answered: z.array(keySchema).describe("Comments with an answer the person hasn't seen."),
  failed: z.array(keySchema).describe("Comments that didn't reach the agent."),
  asked: z.array(keySchema).default([]).describe("Questions the person hasn't answered."),
});

const claimCountsSchema = z.record(z.enum(claimStatuses), z.int().min(0));

export const listedSchema = z.object({
  status: z.enum(topicStatuses).describe("approved while the person's approval counts."),
  claims: claimCountsSchema.describe(
    "How many of its claims have each status, without the doubts the person answered.",
  ),
  answeredDoubts: z
    .int()
    .min(0)
    .default(0)
    .describe("Doubts the person answered. They don't wait, and they aren't proven either."),
  news: commentNewsSchema.default({ answered: [], failed: [], asked: [] }),
  merged: z.boolean().default(false).describe("True once the change is in its base."),
  started: z.boolean().default(false).describe("Whether the person marked any file."),
});

export const topicsSchema = z.object({
  topics: z.array(topicSchema.extend(listedSchema.shape)),
});

export const topicVersionSchema = z.object({
  topicId: z.uuid(),
  version: z.int().min(1),
  headSha: commitShaSchema,
});

export const topicDetailSchema = z.object({
  topic: topicSchema,
  project: projectSchema,
  explainers: z.array(explainerSummarySchema),
  claims: z.array(claimSchema),
  evidence: z.array(evidenceSchema),
  comments: z.array(commentSchema).default([]),
  merged: z.boolean().default(false).describe("True once the change is in its base."),
});

export type PullRequestState = NonNullable<Topic["prState"]>;
export type AgentTarget = z.infer<typeof agentTargetSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type ListedTopic = z.infer<typeof topicsSchema>["topics"][number];
export type SaveTopic = z.infer<typeof saveTopicSchema>;
export type Explainer = z.infer<typeof explainerSchema>;
export type SaveExplainer = z.infer<typeof saveExplainerSchema>;
export type TopicDetail = z.infer<typeof topicDetailSchema>;
