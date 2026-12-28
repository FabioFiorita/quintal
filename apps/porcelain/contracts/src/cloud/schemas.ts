import { z } from "zod";
import { nameSchema, timestampSchema } from "../shared.ts";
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

export type Machine = z.infer<typeof machineSchema>;
export type SaveMachine = z.infer<typeof saveMachineSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type CloudErrorCode = (typeof cloudErrorCodes)[number];
