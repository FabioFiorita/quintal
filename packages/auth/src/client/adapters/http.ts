import { z } from "zod";
import {
  appOriginHeader,
  deviceIdHeader,
  signInMethods,
  signOutDeviceSchema,
  signedInDevicesSchema,
  tokenSessionHeader,
  twoFactorCookieHeader,
  type ChangeName,
  type ChangePassword,
  type Credentials,
  type IdTokenSignIn,
  type PasswordCheck,
  type RequestPasswordReset,
  type ResetPassword,
  type Session,
  type SignInMethod,
  type SignInResult,
  type SignOutDevice,
  type SocialSignInLink,
  type TwoFactorCode,
  type TwoFactorSetup,
} from "../../contracts/schemas.ts";
import type { AccountClient, AccountFailureCode, AccountProduct } from "../account.ts";
import type { SessionStore } from "../session-store.ts";
import { accountInput } from "./account-input.ts";

const betterAuthError = z
  .object({ code: z.string().catch(""), message: z.string().catch("") })
  .catch({ code: "", message: "" });
const betterAuthUser = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullish(),
  emailVerified: z.boolean(),
  twoFactorEnabled: z.boolean().nullish(),
});
const twoFactorChallenge = z.object({ twoFactorRedirect: z.literal(true) });
const twoFactorEnabled = z.object({ totpURI: z.string(), backupCodes: z.array(z.string()) });
const backupCodePattern = /[^\d\s]/;
const betterAuthSession = z.object({ user: betterAuthUser }).nullable();

const accountErrors: Record<string, AccountFailureCode> = {
  INVALID_EMAIL: "invalid_email",
  INVALID_EMAIL_OR_PASSWORD: "wrong_email_or_password",
  PASSWORD_TOO_SHORT: "invalid_password",
  PASSWORD_TOO_LONG: "invalid_password",
  USER_ALREADY_EXISTS: "email_taken",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "email_taken",
  INVALID_TOKEN: "invalid_reset_link",
  INVALID_PASSWORD: "wrong_password",
  INVALID_CODE: "wrong_code",
  INVALID_BACKUP_CODE: "wrong_code",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "too_many_requests",
  ACCOUNT_TEMPORARILY_LOCKED: "too_many_requests",
  INVALID_TWO_FACTOR_COOKIE: "sign_in_expired",
  INVALID_NAME: "invalid_name",
};

const addingErrors: Record<string, AccountFailureCode> = {
  UNAUTHORIZED: "not_signed_in",
  SOCIAL_ACCOUNT_ALREADY_LINKED: "sign_in_method_taken",
};

const socialSignInStarted = z.object({ url: z.url() });
const linkedAccounts = z.array(z.object({ providerId: z.string() }));
const methodOfProvider: Record<string, SignInMethod> = {
  credential: "password",
  apple: "apple",
  google: "google",
};

function methodsFrom(accounts: z.infer<typeof linkedAccounts>) {
  const held = new Set(accounts.map(({ providerId }) => methodOfProvider[providerId]));
  return signInMethods.filter((method) => held.has(method));
}

const cancelledOnProviderPage = new Set(["access_denied", "user_cancelled_authorize"]);

export function addSignInMethodProblem(
  error: string | null,
): "sign_in_method_taken" | "sign_in_expired" | undefined {
  if (error === null || error === "" || cancelledOnProviderPage.has(error)) return undefined;
  return error === "account_already_linked_to_different_user"
    ? "sign_in_method_taken"
    : "sign_in_expired";
}

function asSession(user: z.infer<typeof betterAuthUser>): Session {
  return {
    account: {
      id: user.id,
      email: user.email,
      name: user.name ?? "",
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled ?? false,
    },
  };
}

export interface AccountFetchOptions {
  readonly fetch?: typeof fetch;
  readonly session?: SessionStore;
  readonly appOrigin?: string;
  readonly deviceId?: () => Promise<string>;
  readonly userAgent?: string;
  readonly language?: string;
}

export function accountAuthorizer({
  session,
  appOrigin,
  deviceId,
  userAgent,
  language,
}: Omit<AccountFetchOptions, "fetch">): (init: RequestInit) => Promise<RequestInit> {
  if (!session) return async (init) => init;
  return async (init) => {
    const token = await session.get();
    const headers = new Headers(init.headers);
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (appOrigin) headers.set(appOriginHeader, appOrigin);
    if (deviceId) headers.set(deviceIdHeader, await deviceId());
    if (userAgent) headers.set("user-agent", userAgent);
    if (language) headers.set("accept-language", language);
    return { ...init, headers, credentials: "omit" };
  };
}

export function accountFetch({
  fetch: send = fetch,
  ...account
}: AccountFetchOptions): typeof fetch {
  const authorize = accountAuthorizer(account);
  return async (input, init) => send(input, await authorize(init ?? {}));
}

export interface HttpAccountOptions {
  readonly baseUrl: string;
  readonly fetch: typeof fetch;
  readonly session?: SessionStore;
  readonly product: AccountProduct;
}

export function httpAccount({
  baseUrl,
  fetch: request,
  session: store,
  product,
}: HttpAccountOptions): AccountClient {
  const { failures, afterVerificationPath } = product;
  const checked = accountInput(failures);
  let pendingTwoFactor: string | null = null;

  function fail(status: number, code: AccountFailureCode): never {
    throw failures.refused(status, { error: code });
  }

  async function problemIn(response: Response) {
    if (response.status === 429) fail(429, "too_many_requests");
    return betterAuthError.parse(await response.json().catch(() => ({})));
  }

  async function refuse(response: Response, fallback: AccountFailureCode): Promise<never> {
    const { code } = await problemIn(response);
    fail(response.status, accountErrors[code] ?? fallback);
  }

  async function refuseAdding(response: Response): Promise<never> {
    const { code } = await problemIn(response);
    fail(response.status, addingErrors[code] ?? "sign_in_expired");
  }

  async function refuseSocial(response: Response): Promise<never> {
    const { code, message } = await problemIn(response);
    const taken = code === "OAUTH_LINK_ERROR" && message === "account not linked";
    fail(response.status, taken ? "email_taken" : "sign_in_expired");
  }

  function read<Schema extends z.ZodType>(
    { status }: Response,
    schema: Schema,
    body: unknown,
  ): z.output<Schema> {
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw failures.malformed(status, parsed.error);
    return parsed.data;
  }

  async function signInMethodsNow() {
    const response = await request(`${baseUrl}/api/auth/list-accounts`, {});
    if (!response.ok) await refuse(response, "not_signed_in");
    return methodsFrom(read(response, linkedAccounts, await response.json()));
  }

  const post = (path: string, body: unknown) =>
    request(`${baseUrl}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(store ? { [tokenSessionHeader]: "true" } : {}),
        ...(pendingTwoFactor ? { [twoFactorCookieHeader]: pendingTwoFactor } : {}),
      },
      body: JSON.stringify(body),
    });

  async function keepToken(response: Response) {
    const token = response.headers.get("set-auth-token");
    if (store && token) await store.set(token);
  }

  async function sessionFrom(response: Response, body: unknown) {
    await keepToken(response);
    return asSession(read(response, z.object({ user: betterAuthUser }), body).user);
  }

  async function signedIn(response: Response, fallback: AccountFailureCode) {
    if (!response.ok) await refuse(response, fallback);
    return sessionFrom(response, await response.json());
  }

  async function session(signal?: AbortSignal) {
    const response = await request(`${baseUrl}/api/auth/get-session`, { signal });
    if (!response.ok) await refuse(response, "not_signed_in");
    const body = read(response, betterAuthSession, await response.json());
    return body && asSession(body.user);
  }

  async function signedInSession() {
    return (await session()) ?? fail(401, "not_signed_in");
  }

  return {
    async signUp(input: Credentials) {
      const { email, password } = checked.credentials(input);
      return signedIn(
        await post("/sign-up/email", {
          email,
          password,
          name: "",
          callbackURL: afterVerificationPath,
        }),
        "invalid_email",
      );
    },
    async signIn(input: Credentials): Promise<SignInResult> {
      const { email, password } = checked.credentials(input);
      pendingTwoFactor = null;
      const response = await post("/sign-in/email", { email, password });
      if (!response.ok) await refuse(response, "wrong_email_or_password");
      const body: unknown = await response.json();
      if (!twoFactorChallenge.safeParse(body).success) return sessionFrom(response, body);
      pendingTwoFactor = response.headers.get(twoFactorCookieHeader);
      return { twoFactorRequired: true };
    },
    async signInWithIdToken(input: IdTokenSignIn) {
      const { provider, idToken, nonce, authorizationCode, name } = checked.idToken(input);
      pendingTwoFactor = null;
      const response = await post("/sign-in/social", {
        provider,
        idToken: {
          token: idToken,
          nonce,
          user: name && { name: { firstName: name.given, lastName: name.family } },
        },
        authorizationCode,
        callbackURL: afterVerificationPath,
      });
      if (!response.ok) await refuseSocial(response);
      return sessionFrom(response, await response.json());
    },
    async socialSignInLink(input: SocialSignInLink) {
      const { provider, returnTo, returnOnFailure } = checked.socialLink(input);
      const response = await post("/sign-in/social", {
        provider,
        callbackURL: returnTo,
        errorCallbackURL: returnOnFailure,
        disableRedirect: true,
      });
      if (!response.ok) await refuseSocial(response);
      return read(response, socialSignInStarted, await response.json()).url;
    },
    signInMethods: signInMethodsNow,
    async addSignInMethod(input: IdTokenSignIn) {
      const { provider, idToken, nonce, authorizationCode } = checked.idToken(input);
      const response = await post("/link-social", {
        provider,
        idToken: { token: idToken, nonce },
        authorizationCode,
      });
      if (!response.ok) await refuseAdding(response);
      return signInMethodsNow();
    },
    async addSignInMethodLink(input: SocialSignInLink) {
      const { provider, returnTo, returnOnFailure } = checked.socialLink(input);
      const response = await post("/link-social", {
        provider,
        callbackURL: returnTo,
        errorCallbackURL: returnOnFailure,
        disableRedirect: true,
      });
      if (!response.ok) await refuseAdding(response);
      return read(response, socialSignInStarted, await response.json()).url;
    },
    async verifyTwoFactor(input: TwoFactorCode) {
      const code = checked.twoFactorCode(input);
      const path = backupCodePattern.test(code)
        ? "/two-factor/verify-backup-code"
        : "/two-factor/verify-totp";
      const session = await signedIn(await post(path, { code }), "wrong_code");
      pendingTwoFactor = null;
      return session;
    },
    async setUpTwoFactor(input: PasswordCheck): Promise<TwoFactorSetup> {
      const password = checked.password(input);
      const response = await post("/two-factor/enable", { password, issuer: product.name });
      if (!response.ok) await refuse(response, "wrong_password");
      const { totpURI, backupCodes } = read(response, twoFactorEnabled, await response.json());
      return { authenticatorLink: totpURI, backupCodes };
    },
    async confirmTwoFactor(input: TwoFactorCode) {
      const code = checked.twoFactorCode(input);
      const response = await post("/two-factor/verify-totp", { code });
      await signedIn(response, "wrong_code");
      return signedInSession();
    },
    async turnOffTwoFactor(input: PasswordCheck) {
      const response = await post("/two-factor/disable", { password: checked.password(input) });
      if (!response.ok) await refuse(response, "wrong_password");
      await keepToken(response);
    },
    async requestPasswordReset(input: RequestPasswordReset) {
      const response = await post("/request-password-reset", {
        email: checked.resetEmail(input),
        redirectTo: product.resetPasswordPath,
      });
      if (!response.ok) await refuse(response, "invalid_email");
    },
    async resetPassword(input: ResetPassword) {
      const { token, password } = checked.newPassword(input);
      const response = await post("/reset-password", { token, newPassword: password });
      if (!response.ok) await refuse(response, "invalid_reset_link");
    },
    async resendVerification() {
      const { account } = await signedInSession();
      const response = await post("/send-verification-email", {
        email: account.email,
        callbackURL: afterVerificationPath,
      });
      if (!response.ok) await refuse(response, "not_signed_in");
    },
    async changePassword(input: ChangePassword) {
      const response = await post("/change-password", {
        ...checked.passwordChange(input),
        revokeOtherSessions: false,
      });
      if (!response.ok) {
        await refuse(response, response.status === 401 ? "not_signed_in" : "wrong_password");
      }
      await keepToken(response);
    },
    async changeName(input: ChangeName) {
      const response = await post("/update-user", { name: checked.name(input) });
      if (!response.ok) await refuse(response, "not_signed_in");
      return signedInSession();
    },
    async signOut() {
      try {
        await post("/sign-out", {});
      } finally {
        await store?.set(null);
      }
    },
    async signedInDevices() {
      const response = await request(`${baseUrl}/api/auth/signed-in-devices`, {});
      if (!response.ok) await refuse(response, "not_signed_in");
      return read(response, signedInDevicesSchema, await response.json());
    },
    async signOutDevice(input: SignOutDevice) {
      const parsed = signOutDeviceSchema.safeParse(input);
      if (!parsed.success) return;
      const response = await post("/sign-out-device", parsed.data);
      if (!response.ok) await refuse(response, "not_signed_in");
    },
    async signOutOtherDevices() {
      const response = await post("/sign-out-other-devices", {});
      if (!response.ok) await refuse(response, "not_signed_in");
    },
    async deleteAccount() {
      const response = await post("/delete-user", {});
      if (!response.ok) await refuse(response, "not_signed_in");
      await store?.set(null);
    },
    session,
  };
}
