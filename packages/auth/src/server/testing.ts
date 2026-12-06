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

export const testSocialProviders = {
  apple: {
    clientId: "test.quintal.web",
    clientSecret: "apple-test-secret",
    appBundleIdentifier: "test.quintal.app",
  },
  google: {
    clientId: "quintal-test.apps.googleusercontent.com",
    clientSecret: "google-test-secret",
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
}: { onAccountEmail?: (message: AccountEmail) => void } = {}) {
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
      translate: (locale, key) => exampleEmailConfirmedWording[locale][key],
      brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
    }),
    deleteAccountData: async () => {},
    socialSignIn: testSocialProviders,
  });
  const app = authTestApp();
  const dependencies: AuthDependencies = { auth, allowAuthAttempt: rateLimits.allowAuthAttempt };
  return {
    blocked: rateLimits.blocked,
    lastEmail: emails.last,
    rowsIn: (table: "user" | "session" | "account") => database.rowsIn(table),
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
