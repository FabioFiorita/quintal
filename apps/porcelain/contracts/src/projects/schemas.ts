import { z } from "zod";
import { nameSchema, refSchema, timestampSchema } from "../shared.ts";
import { syncModes } from "../values.pure.ts";

export const projectSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  repoPath: z.string().min(1),
  syncMode: z
    .enum(syncModes)
    .describe(
      "A local_only project is never copied to Porcelain's cloud. Only its owner changes that.",
    ),
  cloudCopy: z
    .boolean()
    .default(false)
    .describe("True from the first copy until the cloud confirms that it deleted them all."),
  defaultBranch: refSchema,
  machineId: z.uuid(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const projectsSchema = z.object({ projects: z.array(projectSchema) });

const nearbyRepositorySchema = z.object({
  name: z.string().describe("The folder's name."),
  path: z.string(),
  place: z.string().describe("The path as a person reads it, from ~."),
  usedAt: timestampSchema.describe("When Git last wrote there."),
});

export const nearbyRepositoriesSchema = z.object({ repositories: z.array(nearbyRepositorySchema) });

export const createProjectSchema = z.object({
  name: nameSchema,
  repoPath: z.string().min(1).describe("Absolute path of the repository on the daemon's machine."),
  syncMode: z.enum(syncModes).default("local_only"),
  defaultBranch: refSchema.optional().describe("Read from the repository when absent."),
});

export const updateProjectSchema = z.object({
  name: nameSchema.optional(),
  syncMode: z.enum(syncModes).optional(),
});

export type Project = z.infer<typeof projectSchema>;
export type NearbyRepository = z.infer<typeof nearbyRepositorySchema>;
export type CreateProject = z.input<typeof createProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
