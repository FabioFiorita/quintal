import { z } from "zod";

export const signInCodeLength = 6;

export const signInErrorCodes = [
  "invalid_email",
  "invalid_code",
  "code_expired",
  "too_many_attempts",
  "too_many_requests",
] as const;

export type SignInErrorCode = (typeof signInErrorCodes)[number];

export const emailSchema = z.email().max(254);
export const signInCodeSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^\\d{${signInCodeLength}}$`));

export const sendSignInCodeSchema = z.object({ email: emailSchema });
export const signInSchema = z.object({ email: emailSchema, code: signInCodeSchema });

export const sessionSchema = z.object({
  account: z.object({ id: z.string(), email: z.string() }),
});

export type SendSignInCode = z.input<typeof sendSignInCodeSchema>;
export type SignIn = z.input<typeof signInSchema>;
export type Session = z.infer<typeof sessionSchema>;
