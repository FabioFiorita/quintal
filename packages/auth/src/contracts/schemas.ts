import { spacedTextSchema } from "@quintal/api/contracts";
import { z } from "zod";

export const twoFactorCookieHeader = "two-factor-cookie";
export const tokenSessionHeader = "token-session";
export const appOriginHeader = "expo-origin";

export const passwordLength = { min: 8, max: 128 } as const;

export const accountErrorCodes = [
  "invalid_email",
  "invalid_password",
  "email_taken",
  "wrong_email_or_password",
  "invalid_reset_link",
  "wrong_password",
  "wrong_code",
  "sign_in_expired",
  "too_many_requests",
  "invalid_name",
] as const;

export type AccountErrorCode = (typeof accountErrorCodes)[number];

export const emailErrorCodes: readonly AccountErrorCode[] = ["invalid_email", "email_taken"];

export const emailSchema = z.email().max(254);
export const passwordSchema = z.string().min(passwordLength.min).max(passwordLength.max);

export const displayNameLength = { min: 1, max: 60 } as const;

export const displayNameSchema = spacedTextSchema
  .min(displayNameLength.min)
  .max(displayNameLength.max);

export const changeNameSchema = z.object({ name: displayNameSchema });

export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema });
export const requestPasswordResetSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: z.string().min(1), password: passwordSchema });

export const sessionSchema = z.object({
  account: z.object({
    id: z.string(),
    email: z.string(),
    name: z.string().default("").describe("The display name; empty until the person gives one."),
    emailVerified: z.boolean(),
    twoFactorEnabled: z.boolean(),
  }),
});

export const signInResultSchema = z.union([
  sessionSchema,
  z.object({ twoFactorRequired: z.literal(true) }),
]);

export const twoFactorCodeSchema = z.object({ code: z.string().trim().min(1).max(32) });
export const passwordCheckSchema = z.object({
  password: z.string().min(1).max(passwordLength.max),
});

export const twoFactorSetupSchema = z.object({
  authenticatorLink: z.string().startsWith("otpauth://"),
  backupCodes: z.array(z.string()).min(1),
});

export type ChangeName = z.input<typeof changeNameSchema>;
export type Credentials = z.input<typeof credentialsSchema>;
export type RequestPasswordReset = z.input<typeof requestPasswordResetSchema>;
export type ResetPassword = z.input<typeof resetPasswordSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type SignInResult = z.infer<typeof signInResultSchema>;
export type TwoFactorCode = z.input<typeof twoFactorCodeSchema>;
export type PasswordCheck = z.input<typeof passwordCheckSchema>;
export type TwoFactorSetup = z.infer<typeof twoFactorSetupSchema>;
