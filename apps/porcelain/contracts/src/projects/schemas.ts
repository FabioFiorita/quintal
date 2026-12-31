import { z } from "zod";
import { nameSchema, refSchema, timestampSchema } from "../shared.ts";

export const claudeAccountSchema = z.object({
  id: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .describe("Made from who is signed in. Says nothing about where the account is."),
  email: z.string().min(1),
});

export const silentAccountSchema = claudeAccountSchema.shape.email
  .optional()
  .describe("The project's chosen Claude account, when it didn't answer.");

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
  claudeAccount: claudeAccountSchema
    .nullable()
    .default(null)
    .describe(
      "The only account that Porcelain's own checks, looks and messages to Claude Code may use here. Null while nobody chose.",
    ),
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
  claudeAccountId: claudeAccountSchema.shape.id
    .nullable()
    .optional()
    .describe("One of the computer's accounts, or null for none in particular."),
});

export type ClaudeAccount = z.infer<typeof claudeAccountSchema>;
export type ChangeProject = z.infer<typeof changeProjectSchema>;
export type Project = z.infer<typeof projectSchema>;
export type CreateProject = z.input<typeof createProjectSchema>;
