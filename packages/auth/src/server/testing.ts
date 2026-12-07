import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { emptyTestDatabase, testRateLimits } from "@quintal/api/testing";
import { testAccountEmails } from "../testing/account-emails.ts";
import { createAuth, type SocialSignInOptions } from "./auth.ts";
import type { AccountEmail } from "./email.ts";
import { emailConfirmedPage, type EmailConfirmedWording } from "./email-confirmed.ts";
import type { ResetPasswordWording } from "./reset-password.ts";
import type { AuthDependencies } from "./routes/auth.ts";
import { authTestApp } from "./routes/testing.ts";
import { accountStore } from "./store.ts";

export const testOrigin = "http://auth.test";
export const testPhoneOrigin = "quintal-test://";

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

export const exampleEmailConfirmedWording = {
  en: {
    "emailConfirmed.title": "Email confirmed",
    "emailConfirmed.lead": "You can go back to Example now.",
    "emailExpired.title": "This link has expired",
    "emailExpired.lead": "Go back to Example and request a new one.",
  },
  "pt-BR": {
    "emailConfirmed.title": "E-mail confirmado",
    "emailConfirmed.lead": "Você já pode voltar para o Example.",
    "emailExpired.title": "Este link expirou",
    "emailExpired.lead": "Volte para o Example e peça um novo.",
  },
} satisfies Record<AccountEmail["locale"], Record<EmailConfirmedWording, string>>;

export const exampleResetPasswordWording = {
  en: {
    "resetPage.title": "Set a new password",
    "resetPage.password": "New password",
    "resetPage.hint": "At least 8 characters.",
    "resetPage.submit": "Save",
    "resetPage.failed": "Something went wrong. Try again.",
    "resetPage.doneTitle": "Password updated",
    "resetPage.doneLead": "You can now sign in to Example.",
    "emailExpired.title": exampleEmailConfirmedWording.en["emailExpired.title"],
    "emailExpired.lead": exampleEmailConfirmedWording.en["emailExpired.lead"],
  },
  "pt-BR": {
    "resetPage.title": "Criar uma senha nova",
    "resetPage.password": "Senha nova",
    "resetPage.hint": "Pelo menos 8 caracteres.",
    "resetPage.submit": "Salvar",
    "resetPage.failed": "Algo deu errado. Tente de novo.",
    "resetPage.doneTitle": "Senha atualizada",
    "resetPage.doneLead": "Agora você já pode entrar no Example.",
    "emailExpired.title": exampleEmailConfirmedWording["pt-BR"]["emailExpired.title"],
    "emailExpired.lead": exampleEmailConfirmedWording["pt-BR"]["emailExpired.lead"],
  },
} satisfies Record<AccountEmail["locale"], Record<ResetPasswordWording, string>>;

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
}: { onAccountEmail?: (message: AccountEmail) => void; socialSignIn?: SocialSignInOptions } = {}) {
  const database = emptyTestDatabase<Parameters<typeof accountStore>[0]>();
  await database.migrate(authTables());
  const emails = testAccountEmails(onAccountEmail);
  const rateLimits = testRateLimits();
  const deletedData: string[] = [];
  const auth = createAuth({
    issuer: "Example",
    database: accountStore(database.db),
    secret: "a-test-secret-that-is-long-enough-for-better-auth",
    baseURL: testOrigin,
    trustedOrigins: [testOrigin, testPhoneOrigin],
    sendAccountEmail: emails.send,
    emailConfirmedPage: emailConfirmedPage({
      translate: (locale, key) => exampleEmailConfirmedWording[locale][key],
      brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
    }),
    deleteAccountData: async (accountId) => {
      deletedData.push(accountId);
    },
    socialSignIn,
  });
  const app = authTestApp();
  const dependencies: AuthDependencies = { auth, allowAuthAttempt: rateLimits.allowAuthAttempt };
  return {
    blocked: rateLimits.blocked,
    deletedData: () => [...deletedData],
    deleteAccount: (accountId: string) => auth.deleteAccount(accountId),
    lastEmail: emails.last,
    rowsIn: (table: "user" | "session" | "account") => database.rowsIn(table),
    providerTokens: (provider: "apple" | "google") =>
      database.db
        .prepare(
          `SELECT refresh_token AS refreshToken, id_token AS idToken FROM account WHERE provider_id = ?`,
        )
        .bind(provider)
        .first<{ refreshToken: string | null; idToken: string | null }>(),
    async reset() {
      emails.clear();
      deletedData.length = 0;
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
