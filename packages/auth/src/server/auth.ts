import { expo } from "@better-auth/expo";
import { localeFrom, type Locale } from "@quintal/i18n/locales";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { bearer, twoFactor } from "better-auth/plugins";
import { z } from "zod";
import {
  displayNameLength,
  displayNameSchema,
  passwordLength,
  tokenSessionHeader,
} from "../contracts/schemas.ts";
import {
  appleClientSecret,
  appleOrigin,
  exchangeAppleCode,
  revokeAppleToken,
  tokenClaimsOf,
  type AppleSignInOptions,
} from "./apple.ts";
import type { SendAccountEmail } from "./email.ts";
import {
  desktopSignIn,
  type DesktopSignInOptions,
  type StartSocialSignIn,
} from "./desktop-sign-in.ts";
import { emailConfirmedLanding, type EmailConfirmedPage } from "./email-confirmed.ts";
import {
  deviceIdFrom,
  everyDeviceSignedOut,
  signedInDevices,
  type OnDevicesSignedOut,
} from "./signed-in-devices.ts";

export type { AppleSignInOptions } from "./apple.ts";
export type { OnDevicesSignedOut, SignedOutDevices } from "./signed-in-devices.ts";

export interface GoogleSignInOptions {
  clientId: string;
  clientSecret: string;
  iosClientId?: string;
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
  desktopSignIn?: DesktopSignInOptions;
  onDevicesSignedOut?: OnDevicesSignedOut;
  waitUntil?: (work: Promise<unknown>) => void;
}

const signedInLifetime = 90 * 24 * 60 * 60;
const resetLinkLifetime = 60 * 60;
const socialSignInPath = "/api/auth/sign-in/social";
const addSignInMethodPath = "/api/auth/link-social";

function displayName(name: unknown) {
  const parsed = displayNameSchema.safeParse(typeof name === "string" ? name : "");
  return parsed.success ? parsed.data : "";
}

function verificationLink(link: string, request: Request | undefined, locale: Locale) {
  if (request?.headers.get(tokenSessionHeader) !== "true") return link;
  const url = new URL(link);
  url.searchParams.set("callbackURL", emailConfirmedLanding(locale));
  return url.href;
}

function resetLink(link: string, request: Request | undefined, locale: Locale) {
  const url = new URL(link);
  const callback = url.searchParams.get("callbackURL");
  if (request?.headers.get(tokenSessionHeader) !== "true" || !callback?.startsWith("/")) {
    return link;
  }
  const landing = new URL(callback, url.origin);
  landing.searchParams.set("lang", locale);
  url.searchParams.set("callbackURL", `${landing.pathname}${landing.search}`);
  return url.href;
}

const providerProfile = (profile: { name?: unknown }) => ({ name: displayName(profile.name) });

function appleProvider(apple: AppleSignInOptions) {
  return async () => {
    const clientSecret = await appleClientSecret(apple, apple.clientId).catch((error: unknown) => {
      console.error("Sign in with Apple is off: its private key doesn't sign", error);
      return null;
    });
    return {
      enabled: clientSecret !== null,
      clientId: apple.clientId,
      clientSecret: clientSecret ?? "",
      appBundleIdentifier: apple.appBundleIdentifier,
      audience: [apple.appBundleIdentifier, apple.clientId].filter((id) => id !== undefined),
      mapProfileToUser: providerProfile,
    };
  };
}

function socialProviders({ apple, google }: SocialSignInOptions) {
  return {
    ...(apple && { apple: appleProvider(apple) }),
    ...(google && {
      google: {
        clientId: [google.clientId, google.iosClientId].filter((id) => id !== undefined),
        clientSecret: google.clientSecret,
        mapProfileToUser: providerProfile,
      },
    }),
  } satisfies BetterAuthOptions["socialProviders"];
}

const appleCodeRequest = z.object({
  provider: z.literal("apple"),
  idToken: z.object({ token: z.string() }),
  authorizationCode: z.string().min(1),
});
const signedInUser = z.object({ user: z.object({ id: z.string() }) });

async function appleAuthorizationCode(request: Request) {
  const { pathname } = new URL(request.url);
  if (request.method !== "POST") return null;
  if (pathname !== socialSignInPath && pathname !== addSignInMethodPath) return null;
  const body = appleCodeRequest.safeParse(
    await request
      .clone()
      .json()
      .catch(() => null),
  );
  return body.success
    ? { code: body.data.authorizationCode, adding: pathname === addSignInMethodPath }
    : null;
}

function withoutSessionInAppAddress(response: Response) {
  const location = URL.parse(response.headers.get("location") ?? "");
  if (!location || /^https?:$/.test(location.protocol) || !location.searchParams.has("cookie")) {
    return response;
  }
  location.searchParams.delete("cookie");
  const answer = new Response(response.body, response);
  answer.headers.set("location", location.href);
  return answer;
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
  desktopSignIn: desktop,
  onDevicesSignedOut,
  waitUntil,
}: AuthOptions) {
  const hasWebApp = desktop !== undefined;
  const locale = (request: Request | undefined) =>
    localeFrom(request?.headers.get("accept-language"));
  const appleAccount = async (userId: string) => {
    const { internalAdapter } = await auth.$context;
    const accounts = await internalAdapter.findAccounts(userId);
    return accounts.find((account) => account.providerId === "apple");
  };

  async function keepAppleRefreshToken(apple: AppleSignInOptions, userId: string, code: string) {
    try {
      const account = await appleAccount(userId);
      if (!account) return;
      const tokens = await exchangeAppleCode(apple, code);
      if (tokenClaimsOf(tokens.idToken)?.sub !== account.accountId) {
        throw new Error("Apple's authorization code belongs to another Apple account.");
      }
      const { internalAdapter } = await auth.$context;
      await internalAdapter.updateAccount(account.id, tokens);
    } catch (error) {
      console.error("Couldn't keep Apple's refresh token for a sign-in", error);
    }
  }

  async function appleHolder(request: Request, response: Response, adding: boolean) {
    if (adding) return (await auth.api.getSession({ headers: request.headers }))?.user.id;
    const signedIn = signedInUser.safeParse(
      await response
        .clone()
        .json()
        .catch(() => null),
    );
    return signedIn.success ? signedIn.data.user.id : undefined;
  }

  async function revokeApple(apple: AppleSignInOptions, userId: string) {
    try {
      const account = await appleAccount(userId);
      if (!account?.refreshToken) return;
      await revokeAppleToken(apple, {
        refreshToken: account.refreshToken,
        idToken: account.idToken,
      });
    } catch (error) {
      console.error("Apple still holds the sign-in of a deleted account", userId, error);
    }
  }

  const startSocial: StartSocialSignIn = async (body, headers) => {
    const { headers: answer, response } = await auth.api.signInSocial({
      body: { ...body, disableRedirect: true },
      headers,
      returnHeaders: true,
    });
    if (!response.url) throw new Error(`${body.provider} gave no sign-in address.`);
    return { url: response.url, cookies: answer.getSetCookie() };
  };

  const auth = betterAuth({
    database,
    secret,
    baseURL,
    basePath: "/api/auth",
    trustedOrigins: socialSignIn.apple ? [...trustedOrigins, appleOrigin] : trustedOrigins,
    socialProviders: socialProviders(socialSignIn),
    advanced: {
      disableOriginCheck: false,
      ...(waitUntil && { backgroundTasks: { handler: waitUntil } }),
    },
    session: {
      expiresIn: signedInLifetime,
      freshAge: 0,
      additionalFields: { deviceId: { type: "string", required: false, input: false } },
    },
    account: {
      accountLinking: { allowDifferentEmails: true },
    },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: passwordLength.min,
      maxPasswordLength: passwordLength.max,
      resetPasswordTokenExpiresIn: resetLinkLifetime,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await onDevicesSignedOut?.(everyDeviceSignedOut(user.id));
      },
      sendResetPassword: async ({ user, url }, request) =>
        sendAccountEmail({
          kind: "reset_password",
          email: user.email,
          link: resetLink(url, request, locale(request)),
          locale: locale(request),
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: hasWebApp,
      sendVerificationEmail: async ({ user, url }, request) =>
        sendAccountEmail({
          kind: "verify_email",
          email: user.email,
          link: verificationLink(url, request, locale(request)),
          locale: locale(request),
        }),
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            const deviceId = deviceIdFrom(context?.headers ?? context?.request?.headers);
            return { data: { ...session, deviceId } };
          },
        },
      },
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
        beforeDelete: async (user) => {
          if (socialSignIn.apple) await revokeApple(socialSignIn.apple, user.id);
          await deleteAccountData(user.id);
        },
      },
    },
    plugins: [
      expo(),
      bearer(),
      twoFactor({ issuer, backupCodeOptions: { amount: 10 } }),
      signedInDevices(onDevicesSignedOut),
      ...(desktop ? [desktopSignIn(desktop, startSocial)] : []),
    ],
  });
  async function signedIn(request: Request) {
    const usesCookie = !request.headers.has("authorization");
    const result = await auth.api.getSession({
      headers: request.headers,
      query: { disableRefresh: usesCookie },
    });
    return result && { accountId: result.user.id, sessionId: result.session.id };
  }

  return {
    handler: async (request: Request) => {
      const apple = socialSignIn.apple ? await appleAuthorizationCode(request) : null;
      const response = withoutSessionInAppAddress(await auth.handler(request));
      if (apple !== null && socialSignIn.apple && response.ok) {
        const userId = await appleHolder(request, response, apple.adding);
        if (userId) await keepAppleRefreshToken(socialSignIn.apple, userId, apple.code);
      }
      return response;
    },
    emailConfirmed: emailConfirmedPage,
    signedIn,
    accountId: async (request: Request) => (await signedIn(request))?.accountId ?? null,
  };
}

export type Auth = ReturnType<typeof createAuth>;
