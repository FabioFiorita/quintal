import { z } from "zod";

export const healthSchema = z.object({ status: z.literal("ok") });

export const invalidGreetingNameCode = "invalid_name_length";

export const createGreetingSchema = z.object({
  name: z
    .string()
    .overwrite((name) => name.trim().replace(/\s+/g, " "))
    .refine((name) => name.length >= 1 && name.length <= 80, {
      message: invalidGreetingNameCode,
    })
    .describe("Trimmed and whitespace-collapsed before the 1–80 character check."),
});

export const greetingSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  message: z.string(),
  createdAt: z.iso.datetime(),
});

export const greetingsSchema = z.array(greetingSchema).max(50);
export const apiErrorSchema = z.object({ error: z.enum(["invalid_greeting"]) });

export type Health = z.infer<typeof healthSchema>;
export type CreateGreeting = z.infer<typeof createGreetingSchema>;
export type Greeting = z.infer<typeof greetingSchema>;
export type Greetings = z.infer<typeof greetingsSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
