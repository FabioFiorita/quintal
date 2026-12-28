import { z } from "zod";
import { commitShaSchema, timestampSchema } from "../shared.ts";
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
  tools: z.object({ claude: toolSchema, codex: toolSchema }),
  cloud: z.boolean().describe("Whether it has a Porcelain account to copy synced projects to."),
});

export const mediaTicketSchema = z.object({
  path: z
    .string()
    .describe(
      "Add /explainer/<kind>/<entry> or /evidence/<id>/media/<side> for a player or frame.",
    ),
  expiresAt: timestampSchema,
});

const topicVersionSchema = z.object({
  topicId: z.uuid(),
  version: z.int().min(1),
  headSha: commitShaSchema,
});

export const liveEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("connected"),
    protocolVersion: z.literal(protocolVersion),
    topics: z
      .array(topicVersionSchema)
      .describe("Every topic's version, so a reader who was away knows exactly what moved."),
  }),
  topicVersionSchema.extend({ type: z.literal("topic.updated") }),
  z.object({ type: z.literal("project.updated"), projectId: z.uuid() }),
]);

export type DaemonErrorCode = (typeof daemonErrorCodes)[number];
export type MachineStatus = z.infer<typeof machineStatusSchema>;
export type MediaTicket = z.infer<typeof mediaTicketSchema>;
export type LiveEvent = z.infer<typeof liveEventSchema>;
