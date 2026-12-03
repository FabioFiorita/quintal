import { z } from "zod";

export const passwordLength = { min: 8, max: 128 } as const;

export const accountErrorCodes = [
  "invalid_email",
  "invalid_password",
  "email_taken",
  "wrong_email_or_password",
  "invalid_reset_link",
  "too_many_requests",
] as const;

export type AccountErrorCode = (typeof accountErrorCodes)[number];

export const emailSchema = z.email().max(254);
export const passwordSchema = z.string().min(passwordLength.min).max(passwordLength.max);

export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema });
export const requestPasswordResetSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: z.string().min(1), password: passwordSchema });

export const sessionSchema = z.object({
  account: z.object({ id: z.string(), email: z.string(), emailVerified: z.boolean() }),
});

export type Credentials = z.input<typeof credentialsSchema>;
export type RequestPasswordReset = z.input<typeof requestPasswordResetSchema>;
export type ResetPassword = z.input<typeof resetPasswordSchema>;
export type Session = z.infer<typeof sessionSchema>;
