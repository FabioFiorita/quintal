import { z } from "zod";
import { claimSchema } from "../claims/schemas.ts";
import { evidenceSchema } from "../evidence/schemas.ts";
import { projectSchema } from "../projects/schemas.ts";
import { nameSchema, timestampSchema } from "../shared.ts";
import { topicSchema } from "../topics/schemas.ts";
import { cloudErrorCodes, languages, themes } from "../values.pure.ts";

export const cloudErrorSchema = z.object({ error: z.enum(cloudErrorCodes) });

const daemonUrlSchema = z.url({ protocol: /^https?$/ }).max(500);

export const machineSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  tailscaleUrl: daemonUrlSchema.nullable(),
  lanUrl: daemonUrlSchema.nullable(),
  protocolVersion: z.int().min(1).describe("What the machine's daemon speaks."),
  lastSeenAt: timestampSchema,
});

export const saveMachineSchema = machineSchema.omit({ id: true, lastSeenAt: true });

export const machinesSchema = z.object({ machines: z.array(machineSchema) });

export const preferencesSchema = z.object({
  theme: z.enum(themes),
  language: z.enum(languages).nullable().describe("Null follows the device."),
  defaultMachineId: z.uuid().nullable(),
});

const onlySynced = {
  error: "local_only_project" satisfies (typeof cloudErrorCodes)[number],
};

export const syncedTopicSchema = z.object({
  project: projectSchema
    .pick({ id: true, name: true, defaultBranch: true, machineId: true })
    .extend({ syncMode: z.literal("synced", onlySynced) }),
  topic: topicSchema.omit({ worktreePath: true, checkedOutBranch: true, agentTarget: true }),
  claims: z.array(claimSchema).max(500),
  metrics: z
    .array(evidenceSchema.omit({ before: true, after: true }))
    .max(500)
    .describe("Videos and pictures stay on the machine that has them."),
});

export const syncedTopicsSchema = z.object({ topics: z.array(syncedTopicSchema) });

export type Machine = z.infer<typeof machineSchema>;
export type SaveMachine = z.infer<typeof saveMachineSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type SyncedTopic = z.infer<typeof syncedTopicSchema>;
export type CloudErrorCode = (typeof cloudErrorCodes)[number];
