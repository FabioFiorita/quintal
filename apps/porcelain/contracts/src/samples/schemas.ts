import { z } from "zod";
import { silentAccountSchema } from "../projects/schemas.ts";
import { commitShaSchema, nameSchema, repoFileSchema, timestampSchema } from "../shared.ts";
import { checkerProblems, checkers } from "../values.pure.ts";

const sampleSchema = z.object({
  part: nameSchema.describe("The kind of part it shows, such as Route."),
  text: z.string().max(300).describe("What this kind of part does."),
  path: repoFileSchema,
  startLine: z.int().min(1),
  endLine: z.int().min(1),
  opening: z.string().default("").describe("Its first lines, to show before the file is open."),
  alike: z
    .array(
      z.object({
        path: repoFileSchema,
        differs: z.string().max(300).nullable().describe("How it is built another way."),
      }),
    )
    .describe("The other files that are the same kind of part."),
});

const areaSchema = z.string().trim().min(1).max(200);

export const changeSamplesSchema = z.object({
  headSha: commitShaSchema.describe("The commit the lines are from."),
  madeBy: z.enum(checkers),
  lookedAt: timestampSchema,
  samples: z.array(sampleSchema),
});

export const samplesOfChangeSchema = z.object({
  look: changeSamplesSchema.nullable(),
  reading: z.boolean().describe("Whether an agent is reading the change now."),
});

export const projectSamplesSchema = changeSamplesSchema.extend({
  area: areaSchema.describe("The part of the project, in the person's words."),
  areas: z.array(nameSchema).describe("Parts the person could ask to see next."),
});

export const samplesOfProjectSchema = z.object({
  headSha: commitShaSchema.describe("Where the main checkout is now."),
  folders: z.array(repoFileSchema).describe("Where most of the code is, the largest first."),
  sizes: z.record(z.string(), z.int()).default({}).describe("How many code files each folder has."),
  looks: z.array(projectSamplesSchema).describe("The newest first."),
  reading: z.array(areaSchema).describe("The parts that an agent is reading now."),
});

export const lookSchema = z.object({ area: areaSchema });

export const lookedSchema = z.object({
  problem: z.enum(checkerProblems).nullable(),
  silentAccount: silentAccountSchema,
});

export const sampleCommentSchema = z.object({
  id: z.string(),
  area: z.string(),
  part: z.string(),
  headSha: z.string(),
  path: z.string(),
  startLine: z.number(),
  endLine: z.number(),
  body: z.string(),
  alike: z.array(z.string()),
});

export type SampleComment = Readonly<z.infer<typeof sampleCommentSchema>>;
export type Sample = z.infer<typeof sampleSchema>;
export type ChangeSamples = z.infer<typeof changeSamplesSchema>;
export type SamplesOfChange = z.infer<typeof samplesOfChangeSchema>;
export type ProjectSamples = z.infer<typeof projectSamplesSchema>;
export type SamplesOfProject = z.infer<typeof samplesOfProjectSchema>;
export type Looked = z.infer<typeof lookedSchema>;
