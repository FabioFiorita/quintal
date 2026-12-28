import { z } from "zod";
import { nameSchema, refSchema, timestampSchema } from "../shared.ts";

export const projectSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  repoPath: z.string().min(1),
  defaultBranch: refSchema,
  machineId: z.uuid(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const projectsSchema = z.object({ projects: z.array(projectSchema) });

export const createProjectSchema = z.object({
  name: nameSchema.optional().describe("The repository's folder when absent."),
  repoPath: z
    .string()
    .min(1)
    .describe("Absolute path of the repository, or of a worktree or folder in it."),
  defaultBranch: refSchema.optional().describe("Read from the repository when absent."),
});

export type Project = z.infer<typeof projectSchema>;
export type CreateProject = z.input<typeof createProjectSchema>;
