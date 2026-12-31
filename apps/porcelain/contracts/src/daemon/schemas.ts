import { z } from "zod";
import { agentAccountSchema } from "../projects/schemas.ts";
import { timestampSchema } from "../shared.ts";
import { daemonErrorCodes, protocolVersion } from "../values.pure.ts";

export const daemonErrorSchema = z.object({
  error: z.enum(daemonErrorCodes),
  detail: z.string().optional().describe("What Git or the machine said, for the curious."),
});

export const daemonHealthSchema = z.object({
  status: z.literal("ok"),
  protocolVersion: z.literal(protocolVersion),
  version: z.string(),
});

const toolSchema = z.object({ version: z.string().nullable(), signedIn: z.boolean() });

export const machineStatusSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  protocolVersion: z.literal(protocolVersion),
  command: z.string().optional().describe("What runs Porcelain in a terminal on this machine."),
  tools: z.object({ claude: toolSchema, codex: toolSchema }),
  claudeAccounts: z
    .array(agentAccountSchema)
    .optional()
    .describe("Every Claude account signed in on this machine, for a project to choose from."),
  codexAccounts: z.array(agentAccountSchema).optional().describe("The same for Codex."),
});

export const mediaTicketSchema = z.object({
  path: z
    .string()
    .describe(
      "Add /explainer/<kind>/<entry> or /evidence/<id>/media/<side> for a player or frame.",
    ),
  expiresAt: timestampSchema,
});

export type DaemonErrorCode = (typeof daemonErrorCodes)[number];
export type MachineStatus = z.infer<typeof machineStatusSchema>;
export type MediaTicket = z.infer<typeof mediaTicketSchema>;
