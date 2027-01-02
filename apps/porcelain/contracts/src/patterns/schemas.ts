import { locales } from "@quintal/i18n/locales";
import { z } from "zod";
import { silentFolderSchema } from "../projects/schemas.ts";
import { commitShaSchema, nameSchema, repoFileSchema, timestampSchema } from "../shared.ts";
import { checkerProblems, checkers } from "../values.pure.ts";

const areaSchema = z.string().trim().min(1).max(200);
const sentence = z.string().max(400);

const placeInCodeSchema = z.object({
  path: repoFileSchema,
  startLine: z.int().min(1),
  endLine: z.int().min(1),
});

const waySchema = z.object({
  name: nameSchema.describe("What these files do, in a few words."),
  how: sentence.describe("What they do that the others don't."),
  reason: sentence.nullable().describe("Why, when the code says it."),
  example: placeInCodeSchema,
  files: z.array(z.object({ path: repoFileSchema, line: z.int().min(1) })).min(1),
});

const patternSchema = z.object({
  name: nameSchema.describe("The job these files share, such as Forms."),
  finding: sentence.describe("The one thing to know from comparing the ways."),
  worth: z
    .boolean()
    .describe("One of the ways leaves a person who uses the program worse off, for no reason."),
  keep: z.int().min(0).nullable().describe("The way the others could follow."),
  proof: z
    .array(placeInCodeSchema.extend({ way: z.int().min(0) }))
    .min(1)
    .max(2)
    .describe("The lines that show the finding, from the two ways it is about."),
  ways: z.array(waySchema).min(1).describe("The one with the most files first."),
  unsorted: z.array(repoFileSchema).describe("Files with the same job that nobody sorted."),
});

export const readingSchema = z.object({
  area: areaSchema.describe("The part of the project, as a folder or in the person's words."),
  headSha: commitShaSchema.describe("The commit the lines are from."),
  madeBy: z.enum(checkers),
  readAt: timestampSchema,
  patterns: z.array(patternSchema),
});

export const placesSchema = z.object({
  headSha: commitShaSchema,
  madeBy: z.enum(checkers),
  foundAt: timestampSchema,
  parts: z.array(
    z.object({
      name: nameSchema.describe("The app or part, as a person would say it."),
      folder: areaSchema,
      kinds: z.array(z.object({ name: nameSchema, files: z.int().min(1) })),
    }),
  ),
});

export const patternsOfProjectSchema = z.object({
  headSha: commitShaSchema.describe("Where the main checkout is now."),
  folders: z
    .array(z.object({ path: repoFileSchema, files: z.int() }))
    .describe("Where most of the code is, the largest first."),
  places: placesSchema
    .nullable()
    .describe("Where to look, from the names of the files. Null until somebody asked."),
  readings: z.array(readingSchema).describe("The newest first."),
  working: z
    .array(areaSchema.nullable())
    .describe("The parts an agent is reading now. Null is the list of places."),
  problems: z
    .array(
      z.object({
        area: areaSchema.nullable(),
        problem: z.enum(checkerProblems),
        silentFolder: silentFolderSchema,
      }),
    )
    .describe("The parts whose last reading failed."),
});

export const findPatternsSchema = z.object({
  area: areaSchema.optional().describe("Without one, the agent lists the places to look."),
  language: z.enum(locales).describe("The language the agent writes in."),
});

export const patternFileSchema = z.object({ area: areaSchema, path: repoFileSchema });

export const threadStarterSchema = z.object({
  starter: z
    .object({
      agent: z.enum(checkers),
      model: z.string(),
      folder: z.string().nullable(),
    })
    .nullable()
    .describe(
      "What T3 Code would run a new thread with. Null when it doesn't have the agent and account that were chosen for the project.",
    ),
});

export const startThreadSchema = z.object({
  title: nameSchema,
  text: z.string().trim().min(1).max(20_000),
  changesCode: z.boolean().default(false).describe("The agent works in a new worktree."),
});

export const threadStartedSchema = z.object({ started: z.boolean() });

export type PlaceInCode = z.infer<typeof placeInCodeSchema>;
export type Way = z.infer<typeof waySchema>;
export type Pattern = z.infer<typeof patternSchema>;
export type Reading = z.infer<typeof readingSchema>;
export type Places = z.infer<typeof placesSchema>;
export type PatternsOfProject = z.infer<typeof patternsOfProjectSchema>;
export type FindPatterns = z.infer<typeof findPatternsSchema>;
export type ThreadStarter = z.infer<typeof threadStarterSchema>["starter"];
export type StartThread = z.infer<typeof startThreadSchema>;
