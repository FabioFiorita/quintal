import { z } from "zod";
import { silentFolderSchema } from "../projects/schemas.ts";
import { commitShaSchema, keySchema, nameSchema, repoFileSchema } from "../shared.ts";
import {
  changeScopes,
  fileStatuses,
  readMoments,
  changeSides,
  supportKinds,
  surpriseKinds,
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
  returned: z
    .boolean()
    .default(false)
    .describe("The person reviewed this file and it changed after that, so it waits again."),
  supporting: z
    .boolean()
    .default(false)
    .describe(
      "Backs the change without being it, as tests always do and docs usually do. So does every file of a quick step, unless Git shows that its code changed. Who wrote the steps decides the rest, and names decide for files that no step has.",
    ),
  supportKind: z
    .enum(supportKinds)
    .nullable()
    .default(null)
    .describe("What the file's name says it is. Null for code."),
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
  quick: z
    .boolean()
    .default(false)
    .describe(
      "Nothing in this step changes how anything works, such as files that only moved, deleted code, tests and docs.",
    ),
});

const newGroupSchema = relatedFilesSchema.extend({
  supporting: pathsSchema.describe(
    "The files the apps hide until asked, such as docs and edits that only follow from another file. Tests always join them.",
  ),
});

export const setChangeGroupsSchema = z.object({
  groups: z.array(newGroupSchema).min(1).max(200),
});

const surpriseSchema = z.object({
  kind: z
    .enum([...surpriseKinds, "other"])
    .catch("other")
    .describe(
      "wrong is a mistake to send back, added is something nobody asked for, missing was asked for and isn't there, and removed is gone without being asked for. other is a kind this app is too old to know.",
    ),
  text: z.string().max(300).describe("One plain sentence for the person who reviews."),
  why: z.string().max(600).describe("How the agent knows."),
  path: repoFileSchema,
  side: z.enum(changeSides).describe("before when the change removed the line."),
  line: z.int().min(1),
  comment: keySchema
    .optional()
    .describe(
      "Where the agent that built the change says what it thinks of this. Absent when it couldn't be asked.",
    ),
});

export const madeGroupsSchema = setChangeGroupsSchema.extend({
  baseSha: commitShaSchema,
  headSha: commitShaSchema,
  surprises: z
    .array(surpriseSchema)
    .nullable()
    .default(null)
    .describe(
      "What the person may not expect, from a fresh agent, each on a changed line that Git confirms. Null when no agent answered.",
    ),
  surprisesAt: commitShaSchema
    .nullable()
    .default(null)
    .describe("The commit that agent read. Null until one answered."),
  silentFolder: silentFolderSchema,
});

export const reviewedRangeSchema = madeGroupsSchema.pick({ baseSha: true, headSha: true }).extend({
  merged: z
    .boolean()
    .describe("True once the change is in its base. The review then stays on these commits."),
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
  edited: z
    .array(repoFileSchema)
    .describe("Files of quick steps whose code Git shows as changed, so the person reads them."),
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
  related: z
    .object({
      groups: z.array(relatedFilesSchema),
      other: z.array(repoFileSchema).describe("Every changed file that no group has."),
      surprises: madeGroupsSchema.shape.surprises,
      surprisesAt: madeGroupsSchema.shape.surprisesAt,
      silentFolder: silentFolderSchema,
      reading: z.boolean().describe("An agent is looking for surprises now."),
      current: z.boolean().describe("False once the topic has other commits than the groups."),
    })
    .nullable()
    .default(null)
    .describe(
      "The same files in the steps that the agent that built the change wrote. Null until it did.",
    ),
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
  since: z
    .object({
      from: z
        .enum(readMoments)
        .describe("Whether the person had marked the file or written the comment."),
      patch: z.string().describe("From the text the person read to the text now."),
      before: z.string().describe("The text the person read."),
    })
    .nullable()
    .default(null)
    .describe(
      "Only what changed since the person read the file. Null when they haven't, when nothing changed, and when Git no longer has that text or the base has another one.",
    ),
});

export const treeSchema = z.object({ headSha: commitShaSchema, paths: z.array(repoFileSchema) });

export const projectTreeSchema = treeSchema.pick({ paths: true }).extend({
  reviewed: z
    .array(z.object({ folder: z.string(), paths: z.array(z.string()) }))
    .optional()
    .describe("The apps and libraries that open reviews change, with the code beside each change."),
});

export const fileSchema = z.object({ path: repoFileSchema, content: z.string() });

const commitSchema = z.object({
  sha: commitShaSchema,
  author: z.string(),
  authoredAt: z.string(),
  subject: z.string(),
  body: z.string(),
});

export const commitDetailSchema = z.object({
  commit: commitSchema,
  files: z.array(fileChangeSchema),
  patch: z.string(),
  tooLarge: z.boolean(),
});

export const gitActionSchema = z.object({ headSha: commitShaSchema });

export const pullSchema = z.object({
  waiting: z.boolean().describe("Whether origin has commits of this branch to fast-forward to."),
});

export type Surprise = z.infer<typeof surpriseSchema>;
export type FileChange = z.infer<typeof fileChangeSchema>;
export type ChangedFile = z.infer<typeof changedFileSchema>;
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
export type Tree = z.infer<typeof treeSchema>;
export type ProjectTree = z.infer<typeof projectTreeSchema>;

export type RepoFile = z.infer<typeof fileSchema>;
export type Commit = z.infer<typeof commitSchema>;
export type CommitDetail = z.infer<typeof commitDetailSchema>;
