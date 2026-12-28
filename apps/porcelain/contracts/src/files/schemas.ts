import { z } from "zod";
import { commitShaSchema, repoFileSchema } from "../shared.ts";
import {
  checkerProblems,
  checkers,
  fileChoosers,
  filePlaces,
  languages,
  suggestedPlaces,
} from "../values.pure.ts";

const fileChoiceSchema = z.object({
  path: repoFileSchema.describe("A file, or a folder with everything inside it."),
  place: z
    .enum(filePlaces)
    .describe(
      "pinned comes first and hidden leaves the list, but never the search. plain takes back what a suggestion or a folder above says.",
    ),
  by: z.enum(fileChoosers).describe("What the person chose wins over every suggestion."),
});

export const chooseFileSchema = fileChoiceSchema.omit({ by: true });

const suggestedChoiceSchema = z.object({
  path: repoFileSchema,
  place: z.enum(suggestedPlaces),
  reason: z.string().max(300),
  files: z.int().min(1).describe("How many files it holds."),
});

export const fileLayoutSchema = z.object({
  choices: z.array(fileChoiceSchema),
  suggestion: z
    .object({ madeBy: z.enum(checkers), items: z.array(suggestedChoiceSchema) })
    .nullable()
    .describe("Waits for the person. Nothing moves until they accept it."),
});

export const suggestLayoutSchema = z.object({
  language: z.enum(languages).default("en").describe("The language of the reasons."),
});

export const suggestedLayoutSchema = z.object({
  layout: fileLayoutSchema,
  problem: z.enum(checkerProblems).nullable(),
});

export const acceptLayoutSchema = z.object({
  accepted: z
    .array(repoFileSchema)
    .max(100)
    .describe(
      "The suggested paths to use. They replace the ones accepted before. Empty dismisses.",
    ),
});

export const askFilesSchema = z.object({ question: z.string().trim().min(2).max(500) });

const fileMatchSchema = z.object({
  path: repoFileSchema,
  startLine: z.int().min(1),
  endLine: z.int().min(1),
  reason: z.string().max(300),
});

export const filesFoundSchema = askFilesSchema.extend({
  headSha: commitShaSchema,
  matches: z
    .array(fileMatchSchema)
    .describe("Best first. Git lists every file, and the lines say what the agent quoted."),
  answeredBy: z.enum(checkers).nullable(),
  problem: z.enum(checkerProblems).nullable(),
});

export type FileChoice = z.infer<typeof fileChoiceSchema>;
export type ChooseFile = z.infer<typeof chooseFileSchema>;
export type FileLayout = z.infer<typeof fileLayoutSchema>;
export type SuggestedChoice = z.infer<typeof suggestedChoiceSchema>;
export type SuggestLayout = z.input<typeof suggestLayoutSchema>;
export type FileMatch = z.infer<typeof fileMatchSchema>;
export type FilesFound = z.infer<typeof filesFoundSchema>;
