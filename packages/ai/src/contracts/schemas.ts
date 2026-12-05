import { z } from "zod";
import { aiFailedCode, aiImageMimeTypes, aiLimitReachedCode } from "./codes.pure.ts";

export const aiResetsAtSchema = z.iso
  .datetime()
  .describe(
    "When the account's monthly AI allowance starts over: the start of next month, in UTC.",
  );

export const aiUsageSchema = z.object({
  used: z.int().min(0).describe("AI requests the server ran for the account this month."),
  limit: z.int().min(0).describe("AI requests the account may make each month."),
  resetsAt: aiResetsAtSchema,
});

export type AiUsage = z.infer<typeof aiUsageSchema>;

export const aiImageSchema = z.object({
  mimeType: z.enum(aiImageMimeTypes),
  data: z.base64().describe("The image's bytes, base64-encoded."),
});

export type AiImage = z.infer<typeof aiImageSchema>;

export const aiLimitReachedErrorSchema = z.object({
  error: z.literal(aiLimitReachedCode),
  resetsAt: aiResetsAtSchema,
});

export const aiFailedErrorSchema = z.object({
  error: z.literal(aiFailedCode).describe("The model failed or gave an answer that doesn't fit."),
});

export const aiErrorSchema = z.discriminatedUnion("error", [
  aiLimitReachedErrorSchema,
  aiFailedErrorSchema,
]);

export type AiErrorBody = z.infer<typeof aiErrorSchema>;
