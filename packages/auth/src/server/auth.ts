import { expo } from "@better-auth/expo";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { bearer, twoFactor } from "better-auth/plugins";
import {
  displayNameLength,
  displayNameSchema,
  passwordLength,
  tokenSessionHeader,
} from "../contracts/schemas.ts";
import { localeFrom, type AccountEmailLocale, type SendAccountEmail } from "./email.ts";
import { emailConfirmedLanding, type EmailConfirmedPage } from "./email-confirmed.ts";

export interface AppleSignInOptions {
  clientId: string;
  clientSecret: string;
  appBundleIdentifier?: string;
}

export interface GoogleSignInOptions {
  clientId: string;
  clientSecret: string;
}

export interface SocialSignInOptions {
  apple?: AppleSignInOptions;
  google?: GoogleSignInOptions;
}

export interface AuthOptions {
  issuer: string;
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  sendAccountEmail: SendAccountEmail;
  emailConfirmedPage: EmailConfirmedPage;
  deleteAccountData: (accountId: string) => Promise<void>;
  socialSignIn?: SocialSignInOptions;
}

const resetLinkLifetime = 60 * 60;
const appleOrigin = "https://appleid.apple.com";

function displayName(name: unknown) {
  const parsed = displayNameSchema.safeParse(typeof name === "string" ? name : "");
  return parsed.success ? parsed.data : "";
}

function verificationLink(link: string, request: Request | undefined, locale: AccountEmailLocale) {
  if (request?.headers.get(tokenSessionHeader) !== "true") return link;
  const url = new URL(link);
  url.searchParams.set("callbackURL", emailConfirmedLanding(locale));
  return url.href;
}

const providerProfile = (profile: { name?: unknown }) => ({ name: displayName(profile.name) });

function socialProviders({ apple, google }: SocialSignInOptions) {
  return {
    ...(apple && {
      apple: {
        clientId: apple.clientId,
        clientSecret: apple.clientSecret,
        appBundleIdentifier: apple.appBundleIdentifier,
        audience: [apple.appBundleIdentifier, apple.clientId].filter((id) => id !== undefined),
        mapProfileToUser: providerProfile,
      },
    }),
    ...(google && {
      google: {
        clientId: google.clientId,
        clientSecret: google.clientSecret,
        mapProfileToUser: providerProfile,
      },
    }),
  } satisfies BetterAuthOptions["socialProviders"];
}

export function createAuth({
  issuer,
  database,
  secret,
  baseURL,
  trustedOrigins,
  sendAccountEmail,
  emailConfirmedPage,
  deleteAccountData,
  socialSignIn = {},
}: AuthOptions) {
  const locale = (request: Request | undefined) =>
    localeFrom(request?.headers.get("accept-language"));
  const auth = betterAuth({
    database,
    secret,
    baseURL,
    basePath: "/api/auth",
    trustedOrigins: socialSignIn.apple ? [...trustedOrigins, appleOrigin] : trustedOrigins,
    socialProviders: socialProviders(socialSignIn),
    advanced: { disableOriginCheck: false },
    session: { freshAge: 0 },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: passwordLength.min,
      maxPasswordLength: passwordLength.max,
      resetPasswordTokenExpiresIn: resetLinkLifetime,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }, request) =>
        sendAccountEmail({
          kind: "reset_password",
          email: user.email,
          link: url,
          locale: locale(request),
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }, request) =>
        sendAccountEmail({
          kind: "verify_email",
          email: user.email,
          link: verificationLink(url, request, locale(request)),
          locale: locale(request),
        }),
    },
    databaseHooks: {
      user: {
        update: {
          before: async (changes) => {
            if (changes.name === undefined) return { data: changes };
            const name = displayNameSchema.safeParse(changes.name);
            if (!name.success) {
              throw new APIError("BAD_REQUEST", {
                code: "INVALID_NAME",
                message: `The name must have ${displayNameLength.min} to ${displayNameLength.max} characters.`,
              });
            }
            return { data: { ...changes, name: name.data } };
          },
        },
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => deleteAccountData(user.id),
      },
    },
    plugins: [expo(), bearer(), twoFactor({ issuer, backupCodeOptions: { amount: 10 } })],
  });
  return {
    handler: (request: Request) => auth.handler(request),
    emailConfirmed: emailConfirmedPage,
    accountId: async (request: Request) => {
      const result = await auth.api.getSession({ headers: request.headers });
      return result?.user.id ?? null;
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
