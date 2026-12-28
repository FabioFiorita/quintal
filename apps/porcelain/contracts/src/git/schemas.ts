import { z } from "zod";
import { commitShaSchema, keySchema, longTextSchema, repoFileSchema } from "../shared.ts";
import { changeScopes, fileStatuses } from "../values.pure.ts";

const fileChangeSchema = z.object({
  path: repoFileSchema,
  oldPath: repoFileSchema.nullable(),
  status: z.enum(fileStatuses),
  additions: z.int().min(0),
  deletions: z.int().min(0),
  binary: z.boolean(),
});

const changedFileSchema = fileChangeSchema.extend({
  fingerprint: z
    .string()
    .default("")
    .describe("Names this exact change, so a review mark ends when the file changes again."),
  reviewed: z.boolean().default(false),
});

const changeGroupSchema = z.object({
  title: z.string(),
  claimId: keySchema.nullable().describe("The claim that cites these files, when one does."),
  paths: z.array(repoFileSchema),
});

export const changeScopeSchema = z
  .enum(changeScopes)
  .default("topic")
  .describe("topic is everything since the base. working is what isn't committed yet.");

export const changesSchema = z.object({
  scope: z.enum(changeScopes),
  baseSha: commitShaSchema,
  headSha: commitShaSchema,
  files: z.array(changedFileSchema),
  groups: z.array(changeGroupSchema),
});

export const reviewFilesSchema = z.object({
  scope: z.enum(changeScopes),
  reviewed: z.boolean(),
  files: z
    .array(
      changedFileSchema.pick({ path: true }).extend({ fingerprint: z.string().min(1).max(200) }),
    )
    .min(1)
    .max(20_000),
});

export const reviewMarkSchema = reviewFilesSchema.shape.files.element.extend({
  scope: z.enum(changeScopes),
});

export const fileDiffSchema = z.object({
  file: fileChangeSchema,
  patch: z.string(),
  before: z.string().nullable(),
  after: z.string().nullable(),
  tooLarge: z.boolean().describe("True when the file is too big to send, so its text is null."),
});

export const treeSchema = z.object({ headSha: commitShaSchema, paths: z.array(repoFileSchema) });

export const fileSchema = z.object({
  path: repoFileSchema,
  content: z.string(),
  hash: z.string().describe("Send it back when saving, so a newer version is never overwritten."),
});

export const writeFileSchema = fileSchema.extend({
  content: z.string().max(1_000_000),
  hash: z.string().describe("The hash of the version being edited."),
});

const commitSchema = z.object({
  sha: commitShaSchema,
  author: z.string(),
  authoredAt: z.string(),
  subject: z.string(),
  body: z.string(),
});

export const commitLogSchema = z.object({
  commits: z.array(commitSchema),
  hasMore: z.boolean(),
});

export const commitDetailSchema = z.object({
  commit: commitSchema,
  files: z.array(fileChangeSchema),
  patch: z.string(),
  tooLarge: z.boolean(),
});

export const commitChangesSchema = z.object({
  message: longTextSchema.trim().min(1),
  paths: z.array(repoFileSchema).min(1).optional().describe("Every change when absent."),
});

export const discardSchema = z.object({ paths: z.array(repoFileSchema).min(1).max(200) });

export const gitActionSchema = z.object({ headSha: commitShaSchema });

export const discardedSchema = gitActionSchema.extend({
  discarded: z.array(
    z.object({
      path: repoFileSchema,
      blob: commitShaSchema
        .nullable()
        .describe("What was thrown away, still readable with git cat-file -p."),
    }),
  ),
});

export type FileChange = z.infer<typeof fileChangeSchema>;
export type ChangedFile = z.infer<typeof changedFileSchema>;
export type ChangeGroup = z.infer<typeof changeGroupSchema>;
export type ChangeScope = z.infer<typeof changeScopeSchema>;
export type Changes = z.infer<typeof changesSchema>;
export type ReviewFiles = z.infer<typeof reviewFilesSchema>;
export type ReviewMark = z.infer<typeof reviewMarkSchema>;
export type FileDiff = z.infer<typeof fileDiffSchema>;
export type RepoFile = z.infer<typeof fileSchema>;
export type WriteFile = z.infer<typeof writeFileSchema>;
export type Commit = z.infer<typeof commitSchema>;
export type CommitDetail = z.infer<typeof commitDetailSchema>;
export type Discarded = z.infer<typeof discardedSchema>;
