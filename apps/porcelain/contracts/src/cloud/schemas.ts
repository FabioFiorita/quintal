import { z } from "zod";
import { nameSchema, timestampSchema } from "../shared.ts";
import { cloudErrorCodes } from "../values.pure.ts";

export const cloudErrorSchema = z.object({ error: z.enum(cloudErrorCodes) });

const secretSchema = z
  .string()
  .regex(/^[\w-]{43}$/)
  .describe("256 random bits.");

const computerSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  linkedAt: timestampSchema,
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

export const computerAccountSchema = z.object({ email: z.string() });

export const openedComputerSchema = z.object({
  address: z.url().describe("Works once, within a minute. The code is after the #."),
});

export const redeemVisitSchema = z.object({ code: secretSchema });

export const visitSchema = z.object({ visitId: z.uuid() });

export type Computer = z.infer<typeof computerSchema>;
export type LinkedComputer = z.infer<typeof linkedComputerSchema>;
export type CloudErrorCode = (typeof cloudErrorCodes)[number];
