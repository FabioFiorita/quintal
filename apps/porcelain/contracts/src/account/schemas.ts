import { z } from "zod";
import { timestampSchema } from "../shared.ts";

export const accountLinkSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("off") }),
  z.object({
    status: z.literal("waiting"),
    approveAt: z.url().describe("The person opens it in a browser and approves this computer."),
    expiresAt: timestampSchema,
  }),
  z.object({
    status: z.literal("linked"),
    email: z.string().describe("The account that approved this computer."),
    openAt: z.url().describe("Where the person signs in, on any device."),
  }),
]);

export const enterSchema = z.object({ code: z.string().regex(/^[\w-]{43}$/) });

export const doorName = "porcelain-door";

export type AccountLink = z.infer<typeof accountLinkSchema>;
