import { locales } from "@quintal/i18n/locales";
import { z } from "zod";
import { nameSchema, refSchema, timestampSchema } from "../shared.ts";
import { checkers, efforts } from "../values.pure.ts";

const agentFolderSchema = z.string().trim().min(1).max(1024);

const checkerChoiceSchema = z.object({
  agent: z.enum(checkers),
  model: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .nullable()
    .describe("As the agent's own command takes it, such as opus. Null for its usual one."),
  effort: z.enum(efforts).nullable().describe("Null for the agent's usual one."),
});

export const silentFolderSchema = z
  .string()
  .optional()
  .describe("The Claude Code or Codex folder the project uses, when nothing answered from it.");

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
  findsPlacesIn: z
    .enum(locales)
    .nullable()
    .default(null)
    .describe(
      "The language in which Porcelain lists, by itself, the places with patterns to look for. Null while only the person asks.",
    ),
  checker: checkerChoiceSchema
    .nullable()
    .default(null)
    .describe(
      "The agent that Porcelain's own checks and looks use in this project. Null until the person chooses, and none runs before that.",
    ),
  claudeFolder: agentFolderSchema
    .nullable()
    .default(null)
    .describe(
      "The folder of the Claude Code account that may read this project's code, as in CLAUDE_CONFIG_DIR. Null for the computer's usual one.",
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
  findsPlacesIn: z.enum(locales).nullable().optional(),
  checker: checkerChoiceSchema.optional(),
  claudeFolder: agentFolderSchema.nullable().optional(),
  codexFolder: agentFolderSchema.nullable().optional(),
});

export type ChangeProject = z.infer<typeof changeProjectSchema>;
export type Project = z.infer<typeof projectSchema>;
export type CheckerChoice = z.infer<typeof checkerChoiceSchema>;
export type ProjectFolders = Pick<Project, "claudeFolder" | "codexFolder">;
export type ProjectChecker = ProjectFolders & Pick<Project, "checker">;
export type CreateProject = z.input<typeof createProjectSchema>;
