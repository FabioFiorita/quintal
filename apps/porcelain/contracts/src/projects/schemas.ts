import { z } from "zod";
import { nameSchema, refSchema, timestampSchema } from "../shared.ts";

export const agentAccountSchema = z.object({
  id: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .describe("Made from who is signed in. Says nothing about where the account is."),
  email: z.string().min(1),
});

export const silentAccountSchema = agentAccountSchema.shape.email
  .optional()
  .describe("The project's chosen account, when it didn't answer.");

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
  claudeAccount: agentAccountSchema
    .nullable()
    .default(null)
    .describe(
      "The Claude account that may read this project's code. With an account chosen, here or in codexAccount, Porcelain's own checks and looks use no other. Null while nobody chose one of Claude's.",
    ),
  codexAccount: agentAccountSchema
    .nullable()
    .default(null)
    .describe("The same for Codex. Null while nobody chose one of Codex's."),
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
  claudeAccountId: agentAccountSchema.shape.id
    .nullable()
    .optional()
    .describe("One of the computer's Claude accounts, or null for none of them."),
  codexAccountId: agentAccountSchema.shape.id
    .nullable()
    .optional()
    .describe("One of the computer's Codex accounts, or null for none of them."),
});

export type AgentAccount = z.infer<typeof agentAccountSchema>;
export type ChangeProject = z.infer<typeof changeProjectSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectAccounts = Pick<Project, "claudeAccount" | "codexAccount">;
export type CreateProject = z.input<typeof createProjectSchema>;
