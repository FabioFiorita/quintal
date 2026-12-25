import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { emptyTestDatabase, testRateLimits } from "@quintal/api/testing";
import type { Locale } from "@quintal/i18n/locales";
import { accountWording } from "../locales/index.ts";
import { testAccountEmails } from "../testing/account-emails.ts";
import { createAuth, type OnDevicesSignedOut, type SocialSignInOptions } from "./auth.ts";
import type { AccountEmail } from "./email.ts";
import { desktopSignInPage, type DesktopSignInWording } from "./desktop-sign-in.ts";
import { emailConfirmedPage, type EmailConfirmedWording } from "./email-confirmed.ts";
import type { ResetPasswordWording } from "./reset-password.ts";
import type { AuthDependencies } from "./routes/auth.ts";
import { authTestApp } from "./routes/testing.ts";
import { accountStore } from "./store.ts";

export const testOrigin = "http://auth.test";
export const testPhoneOrigin = "quintal-test://";
export const testDesktopReturn = "quintal-test://sign-in";

const appleKeys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
  "sign",
  "verify",
]);
const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", appleKeys.privateKey));

export const testAppleSigningKey = appleKeys.publicKey;

export const testSocialProviders = {
  apple: {
    clientId: "test.quintal.web",
    teamId: "QUINTAL123",
    keyId: "TESTKEY123",
    privateKey: `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCodePoint(...pkcs8))}\n-----END PRIVATE KEY-----`,
    appBundleIdentifier: "test.quintal.app",
  },
  google: {
    clientId: "quintal-test.apps.googleusercontent.com",
    clientSecret: "google-test-secret",
    iosClientId: "quintal-test-ios.apps.googleusercontent.com",
  },
} satisfies SocialSignInOptions;

const shared = accountWording("Example");

export const exampleWording: Record<
  Locale,
  Record<EmailConfirmedWording | ResetPasswordWording | DesktopSignInWording, string>
> = {
  en: {
    ...shared.en,
    "desktopSignIn.signedIn.title": "You're signed in",
    "desktopSignIn.signedIn.lead": "Go back to Example. You can close this tab.",
    "desktopSignIn.failed.title": "Sign-in didn't finish",
    "desktopSignIn.failed.lead": "Go back to Example and try again.",
    "desktopSignIn.expired.title": "This sign-in has expired",
    "desktopSignIn.expired.lead": "Go back to Example and try again.",
    "resetPage.hint": "At least 8 characters.",
    "resetPage.failed": "Something went wrong. Try again.",
    "resetPage.doneTitle": "Password updated",
    "resetPage.doneLead": "You can now sign in to Example.",
  },
  "pt-BR": {
    ...shared["pt-BR"],
    "desktopSignIn.signedIn.title": "Você entrou",
    "desktopSignIn.signedIn.lead": "Volte para o Example. Você pode fechar esta aba.",
    "desktopSignIn.failed.title": "Não deu para entrar",
    "desktopSignIn.failed.lead": "Volte para o Example e tente de novo.",
    "desktopSignIn.expired.title": "Este acesso expirou",
    "desktopSignIn.expired.lead": "Volte para o Example e tente de novo.",
    "resetPage.hint": "Pelo menos 8 caracteres.",
    "resetPage.failed": "Algo deu errado. Tente de novo.",
    "resetPage.doneTitle": "Senha atualizada",
    "resetPage.doneLead": "Agora você já pode entrar no Example.",
  },
};

function authTables() {
  const tables = fileURLToPath(new URL("./tables.ts", import.meta.url));
  const schema = execFileSync(
    "drizzle-kit",
    ["export", "--dialect", "sqlite", "--schema", tables],
    {
      encoding: "utf8",
    },
  );
  return schema.split(/;\s*\n/).filter((sql) => sql.trim());
}

export async function createAuthTestServer({
  onAccountEmail,
  socialSignIn = testSocialProviders,
  onDevicesSignedOut,
  waitUntil,
}: {
  onAccountEmail?: (message: AccountEmail) => void;
  socialSignIn?: SocialSignInOptions;
  onDevicesSignedOut?: OnDevicesSignedOut;
  waitUntil?: (work: Promise<unknown>) => void;
} = {}) {
  const database = emptyTestDatabase<Parameters<typeof accountStore>[0]>();
  await database.migrate(authTables());
  const emails = testAccountEmails(onAccountEmail);
  const rateLimits = testRateLimits();
  const auth = createAuth({
    issuer: "Example",
    database: accountStore(database.db),
    secret: "a-test-secret-that-is-long-enough-for-better-auth",
    baseURL: testOrigin,
    trustedOrigins: [testOrigin, testPhoneOrigin],
    sendAccountEmail: emails.send,
    emailConfirmedPage: emailConfirmedPage({
      wording: exampleWording,
      brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
      appLink: testPhoneOrigin,
    }),
    deleteAccountData: async () => {},
    socialSignIn,
    onDevicesSignedOut,
    waitUntil,
    desktopSignIn: {
      returnTo: testDesktopReturn,
      page: desktopSignInPage({
        wording: exampleWording,
        brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
      }),
    },
  });
  const app = authTestApp();
  const dependencies: AuthDependencies = { auth, allowAuthAttempt: rateLimits.allowAuthAttempt };
  return {
    blocked: rateLimits.blocked,
    lastEmail: emails.last,
    accountId: auth.accountId,
    rowsIn: (table: "user" | "session" | "account" | "verification") => database.rowsIn(table),
    providerTokens: (provider: "apple" | "google") =>
      database.db
        .prepare(
          `SELECT refresh_token AS refreshToken, id_token AS idToken FROM account WHERE provider_id = ?`,
        )
        .bind(provider)
        .first<{ refreshToken: string | null; idToken: string | null }>(),
    sessionDevices: async () =>
      (
        await database.db
          .prepare(`SELECT device_id AS deviceId FROM session ORDER BY created_at, rowid`)
          .all<{ deviceId: string | null }>()
      ).results.map(({ deviceId }: { deviceId: string | null }) => deviceId),
    expireSessionsOf: async (deviceId: string) => {
      await database.db
        .prepare(`UPDATE session SET expires_at = 0 WHERE device_id = ?`)
        .bind(deviceId)
        .run();
    },
    async reset() {
      emails.clear();
      rateLimits.reset();
      await database.clear();
    },
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      app.request(input, init, dependencies),
    async dispose() {
      await database.dispose();
    },
  };
}
