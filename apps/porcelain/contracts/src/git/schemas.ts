import { z } from "zod";
import {
  commitShaSchema,
  keySchema,
  longTextSchema,
  nameSchema,
  repoFileSchema,
} from "../shared.ts";
import {
  changeScopes,
  checkerProblems,
  checkers,
  fileStatuses,
  moveProofs,
  supportKinds,
} from "../values.pure.ts";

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
  supporting: z
    .boolean()
    .default(false)
    .describe(
      "Backs the change without being it, as tests always do and docs usually do. Who grouped the files decides the rest, and names decide for files nobody grouped.",
    ),
  supportKind: z
    .enum(supportKinds)
    .nullable()
    .default(null)
    .describe("What the file's name says it is. Null for code."),
  moved: z
    .enum(moveProofs)
    .nullable()
    .default(null)
    .describe(
      "Set only when Git's own contents prove that a renamed file kept its code. same is byte for byte. imports also changed import paths, and each one still leads to the same file. Null for every other file, renamed ones included.",
    ),
});

const changeGroupSchema = z.object({
  title: z.string(),
  claimId: keySchema.nullable().describe("The claim that cites these files, when one does."),
  paths: z.array(repoFileSchema),
});

const manyPathsSchema = z.array(repoFileSchema).max(20_000);
const pathsSchema = manyPathsSchema.default([]);

const sectionSchema = z.object({
  title: nameSchema.describe("The one edit or fix, such as Swap the payment client."),
  summary: z.string().trim().max(500).default(""),
  core: pathsSchema.describe("The files to read. Empty when every file repeats one edit."),
  repeats: pathsSchema.describe("The files that make the edit the title names."),
});

const relatedFilesSchema = z.object({
  title: nameSchema.describe("What the change does, such as Extract the rate limit."),
  summary: z.string().trim().max(500).default(""),
  core: pathsSchema.describe("The files to read first, where the change itself is."),
  repeats: pathsSchema.describe("The files that only repeat a similar edit."),
  sections: z
    .array(sectionSchema)
    .max(50)
    .default([])
    .describe(
      "Named parts of the change, such as one fix or one repeated edit. The answer lists their files in core and repeats too, for apps that don't know sections.",
    ),
  evidence: z
    .array(keySchema)
    .max(200)
    .default([])
    .describe("The evidence that shows this change, by id."),
});

const newGroupSchema = relatedFilesSchema.extend({
  supporting: manyPathsSchema
    .optional()
    .describe(
      "The files the apps hide until asked, such as docs and edits that only follow from another file. Tests always join them. Names decide when it's absent.",
    ),
});

export const setChangeGroupsSchema = z.object({
  groups: z.array(newGroupSchema).min(1).max(200),
});

export const madeGroupsSchema = setChangeGroupsSchema.extend({
  baseSha: commitShaSchema,
  headSha: commitShaSchema,
  madeBy: z.enum(checkers).nullable().describe("Null when the builder sent them."),
});

export const reviewedRangeSchema = madeGroupsSchema.pick({ baseSha: true, headSha: true }).extend({
  merged: z
    .boolean()
    .describe("True once the change is in its base. The review then stays on these commits."),
});

export const groupChangesSchema = z.object({
  again: z.boolean().default(false).describe("Replaces groups that are already up to date."),
});

export const groupingSchema = z.object({
  groups: z.array(
    z.object({
      title: z.string(),
      files: z.int().min(0),
      supporting: z.int().min(0).default(0),
      sections: z.array(z.object({ title: z.string(), files: z.int().min(0) })).default([]),
    }),
  ),
  other: z.array(repoFileSchema).describe("Changed files that no group names."),
  ignored: z.array(z.string()).describe("Named files that Git doesn't list as changed."),
  problem: z.enum(checkerProblems).nullable(),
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
  related: z
    .object({
      groups: z.array(relatedFilesSchema),
      other: z.array(repoFileSchema).describe("Every changed file that no group has."),
      madeBy: madeGroupsSchema.shape.madeBy,
      current: z.boolean().describe("False once the topic has other commits than the groups."),
    })
    .nullable()
    .default(null)
    .describe("The same files, grouped by what the change does. Null until somebody groups them."),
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
export type NewGroup = z.infer<typeof newGroupSchema>;
export type SetChangeGroups = z.infer<typeof setChangeGroupsSchema>;
export type MadeGroups = z.infer<typeof madeGroupsSchema>;
export type ReviewedRange = z.infer<typeof reviewedRangeSchema>;
export type Grouping = z.infer<typeof groupingSchema>;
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
