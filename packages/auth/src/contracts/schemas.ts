import { spacedTextSchema } from "@quintal/api/contracts";
import { z } from "zod";

export const twoFactorCookieHeader = "two-factor-cookie";
export const tokenSessionHeader = "token-session";
export const appOriginHeader = "expo-origin";
export const deviceIdHeader = "x-device-id";

export const accountRecoveryPaths = ["/api/auth/sign-out", "/api/auth/delete-user"] as const;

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
  "sign_in_method_taken",
] as const;

export type AccountErrorCode = (typeof accountErrorCodes)[number];

export const failureReasonSchema = z.string().regex(/^[\w-]{1,40}$/);

export const signInFailedSchema = z.object({
  method: z.enum(["apple", "google", "email"]),
  code: z.enum([...accountErrorCodes, "offline", "unexpected"]),
  reason: failureReasonSchema.optional(),
});

export type SignInFailed = z.infer<typeof signInFailedSchema>;

export const emailSchema = z.email().max(254);
const passwordSchema = z.string().min(passwordLength.min).max(passwordLength.max);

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

const signInResultSchema = z.union([
  sessionSchema,
  z.object({ twoFactorRequired: z.literal(true) }),
]);

export const socialProviders = ["apple", "google"] as const;
const socialProviderSchema = z.enum(socialProviders);

export const signInMethods = [...socialProviders, "password"] as const;
const signInMethodSchema = z.enum(signInMethods);

const appleRelayDomain = "@privaterelay.appleid.com";

export function isAppleRelayEmail(email: string) {
  return email.toLowerCase().endsWith(appleRelayDomain);
}

export const idTokenSignInSchema = z.object({
  provider: socialProviderSchema,
  idToken: z.string().min(1),
  nonce: z.string().min(1).optional(),
  authorizationCode: z
    .string()
    .min(1)
    .optional()
    .describe(
      "The code Sign in with Apple hands the app, which the server trades for a token it revokes when the account is deleted.",
    ),
  name: z
    .object({ given: z.string().optional(), family: z.string().optional() })
    .optional()
    .describe("The name Apple hands the app on the first sign-in only, outside the token."),
});

export const socialSignInLinkSchema = z.object({
  provider: socialProviderSchema,
  returnTo: z.string().min(1),
  returnOnFailure: z
    .string()
    .min(1)
    .optional()
    .describe("Where the browser comes back when the person cancels or the sign-in fails."),
});

export const twoFactorCodeSchema = z.object({ code: z.string().trim().min(1).max(32) });
export const passwordCheckSchema = z.object({
  password: z.string().min(1).max(passwordLength.max),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(passwordLength.max),
  newPassword: passwordSchema,
});

const twoFactorSetupSchema = z.object({
  authenticatorLink: z.string().startsWith("otpauth://"),
  backupCodes: z.array(z.string()).min(1),
});

const signedInDeviceSchema = z.object({
  id: z.string().describe("Names the sign-in on the server; it can't be used to sign in."),
  userAgent: z.string().describe("What the device said it was when it signed in; may be empty."),
  lastActiveAt: z.iso.datetime(),
  thisDevice: z.boolean(),
});
export const signedInDevicesSchema = z.array(signedInDeviceSchema);

export function thisDeviceFirst<Device extends Pick<SignedInDevice, "thisDevice" | "lastActiveAt">>(
  devices: readonly Device[],
) {
  return [...devices].sort(
    (a, b) =>
      Number(b.thisDevice) - Number(a.thisDevice) || b.lastActiveAt.localeCompare(a.lastActiveAt),
  );
}
export const signOutDeviceSchema = z.object({ id: z.string().min(1).max(200) });

export type ChangeName = z.input<typeof changeNameSchema>;
export type Credentials = z.input<typeof credentialsSchema>;
export type RequestPasswordReset = z.input<typeof requestPasswordResetSchema>;
export type ResetPassword = z.input<typeof resetPasswordSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type SignInResult = z.infer<typeof signInResultSchema>;
export type SocialProvider = z.infer<typeof socialProviderSchema>;
export type SignInMethod = z.infer<typeof signInMethodSchema>;
export type IdTokenSignIn = z.input<typeof idTokenSignInSchema>;
export type SocialSignInLink = z.input<typeof socialSignInLinkSchema>;
export type TwoFactorCode = z.input<typeof twoFactorCodeSchema>;
export type PasswordCheck = z.input<typeof passwordCheckSchema>;
export type ChangePassword = z.input<typeof changePasswordSchema>;
export type TwoFactorSetup = z.infer<typeof twoFactorSetupSchema>;
export type SignedInDevice = z.infer<typeof signedInDeviceSchema>;
export type SignOutDevice = z.input<typeof signOutDeviceSchema>;
