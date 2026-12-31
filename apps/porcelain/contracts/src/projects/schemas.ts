import { z } from "zod";
import { nameSchema, refSchema, timestampSchema } from "../shared.ts";

const agentFolderSchema = z.string().trim().min(1).max(1024);

export const silentFolderSchema = z
  .string()
  .optional()
  .describe("The project's own Claude Code or Codex folder, when nothing answered from it.");

export const projectSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  repoPath: z.string().min(1),
  defaultBranch: refSchema,
  machineId: z.uuid(),
  asksSince: timestampSchema
    .nullable()
    .default(null)
    .describe(
      "Porcelain asks for a review by itself once a pull request opened after this is ready. Null while only the person asks.",
    ),
  claudeFolder: agentFolderSchema
    .nullable()
    .default(null)
    .describe(
      "The folder of the Claude Code account that may read this project's code, as in CLAUDE_CONFIG_DIR. With a folder here or in codexFolder, Porcelain's own checks and looks use no other account. Null for the computer's usual one.",
    ),
  codexFolder: agentFolderSchema
    .nullable()
    .default(null)
    .describe("The same for Codex, as in CODEX_HOME."),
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
});

export const changeProjectSchema = z.object({
  asks: z.boolean().optional(),
  claudeFolder: agentFolderSchema.nullable().optional(),
  codexFolder: agentFolderSchema.nullable().optional(),
});

export type ChangeProject = z.infer<typeof changeProjectSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectFolders = Pick<Project, "claudeFolder" | "codexFolder">;
export type CreateProject = z.input<typeof createProjectSchema>;
