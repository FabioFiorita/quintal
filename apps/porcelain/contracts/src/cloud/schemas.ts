import { z } from "zod";
import { nameSchema, timestampSchema } from "../shared.ts";
import { reviewSettingsSchema } from "./reviews.ts";
import { clipTypes, cloudErrorCodes } from "../values.pure.ts";

export const cloudErrorSchema = z.object({ error: z.enum(cloudErrorCodes) });

const secretSchema = z
  .string()
  .regex(/^[\w-]{43}$/)
  .describe("256 random bits.");

const computerSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  linkedAt: timestampSchema,
  machineId: z
    .uuid()
    .nullable()
    .default(null)
    .describe("The machine its projects name. Null until it said so."),
  online: z.boolean().describe("Its tunnel is connected now."),
});

export const computersSchema = z.object({ computers: z.array(computerSchema) });

export const startLinkSchema = z.object({ name: nameSchema.describe("The computer's own name.") });

export const linkStartedSchema = z.object({
  code: secretSchema.describe("Goes in the address the person opens to approve."),
  secret: secretSchema.describe("Stays on the computer, and collects what the approval made."),
  expiresAt: timestampSchema,
});

export const linkRequestSchema = z.object({ name: nameSchema, expiresAt: timestampSchema });

export const linkedComputerSchema = z.object({
  computerId: z.uuid(),
  secret: secretSchema.describe("How this computer proves itself to the account server."),
  host: z.string().regex(/^[a-z0-9.-]+$/),
  tunnelToken: z.string().min(1),
  email: z.string().describe("The account that approved it."),
});

export const claimedLinkSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("waiting") }),
  linkedComputerSchema.extend({ status: z.literal("linked") }),
]);

export const computerAccountSchema = z.object({
  email: z.string(),
  settings: reviewSettingsSchema.optional().describe("What the person chose for old reviews."),
  doorKey: z.string().optional().describe("Proves that a request at the door is the server's."),
});

export const openedComputerSchema = z.object({
  address: z.url().describe("Works once, within a minute. The code is after the #."),
});

export const oneUseCodeSchema = z.object({ code: secretSchema });

export const visitSchema = z.object({ visitId: z.uuid() });

const clipPartSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const clipParams = z.object({ clip: clipPartSchema.describe("Made from the video.") });

const clipKeySchema = clipPartSchema.describe("Locks the video. Only the computer can make it.");

export const keptClipHeaders = z.object({
  "content-type": z.enum(clipTypes),
  "clip-key": clipKeySchema,
});

export const playedClipSchema = z.object({ visit: z.uuid(), key: clipKeySchema });

export type Computer = z.infer<typeof computerSchema>;
export type LinkedComputer = z.infer<typeof linkedComputerSchema>;
export type CloudErrorCode = (typeof cloudErrorCodes)[number];
