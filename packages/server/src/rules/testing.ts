import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { testDatabase, workerEnvironments } from "@quintal/api/testing";
import {
  appOriginHeader,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "@quintal/auth/contracts";
import { appleAppSiteAssociationPath } from "@quintal/auth/server";
import { authenticatorCode } from "@quintal/auth/testing";
import { testSubscriptionRoutes, testTrialReminders } from "@quintal/subscriptions/server/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { JobServices } from "../jobs.ts";
import {
  productOrigins,
  productTrialEmail,
  type AccountProduct,
  type ServerProduct,
} from "../product.ts";
import type { testServer, TestServerOverrides } from "../testing.ts";

type Server = Omit<ReturnType<typeof testServer>, "services" | "fetchWith"> &
  Awaited<ReturnType<Parameters<typeof testSubscriptionRoutes>[0]>>;

type AccountServer = Pick<Server, "origin" | "fetch" | "lastEmail" | "reset" | "dispose">;

export function testAccountServerRules(
  product: AccountProduct,
  {
    fileInServer,
    openApiDocument,
    createTestApp,
  }: {
    fileInServer: string;
    openApiDocument: () => unknown;
    createTestApp: () => Promise<AccountServer>;
  },
) {
  test("the committed OpenAPI document matches the routes", async () => {
    const committed = await readFile(new URL("./openapi.json", fileInServer), "utf8");
    expect(JSON.parse(committed), "Run pnpm openapi:generate").toEqual(openApiDocument());
  });

  describe("accounts opened in the product's own apps", () => {
    const ana = { email: "ana@example.com", password: "correct horse battery", name: "" };
    const phone = { [tokenSessionHeader]: "true", "accept-language": "pt-BR,pt;q=0.9" };
    let server: AccountServer;
    beforeAll(async () => {
      server = await createTestApp();
    });
    afterAll(() => server.dispose());
    beforeEach(() => server.reset());

    async function post(path: string, body: unknown, headers: Record<string, string>) {
      const response = await server.fetch(`${server.origin}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...phone, ...headers },
        body: JSON.stringify(body),
      });
      return response;
    }

    async function pendingTwoStep(headers: Record<string, string>) {
      const signUp = await post("/sign-up/email", ana, headers);
      const bearer = { authorization: `Bearer ${signUp.headers.get("set-auth-token")}` };
      const enabled = await post("/two-factor/enable", { password: ana.password }, bearer);
      const { totpURI, backupCodes } = (await enabled.json()) as {
        totpURI: string;
        backupCodes: string[];
      };
      await post("/two-factor/verify-totp", { code: await authenticatorCode(totpURI) }, bearer);
      return async (kind: "totp" | "backup-code", origin: Record<string, string>) => {
        const signIn = await post("/sign-in/email", ana, headers);
        const code = kind === "totp" ? await authenticatorCode(totpURI) : backupCodes.shift();
        return post(
          `/two-factor/verify-${kind}`,
          { code },
          { [twoFactorCookieHeader]: signIn.headers.get(twoFactorCookieHeader) ?? "", ...origin },
        );
      };
    }

    test.each(productOrigins(product.schemes))(
      "%s confirms an email address on the product's page and finishes two-step sign-in",
      async (origin) => {
        const enter = await pendingTwoStep({ [appOriginHeader]: origin });
        const link = server.lastEmail(ana.email, "verify_email")?.link ?? "";
        const opened = await server.fetch(link, { redirect: "manual" });
        const landing = new URL(opened.headers.get("location") ?? "", server.origin);
        const page = await (await server.fetch(landing)).text();
        expect(page).toContain(`<h1>${product.wording["pt-BR"]["emailConfirmed.title"]}</h1>`);
        expect(page).toContain(`--accent: ${product.brand.accent};`);
        for (const [kind, header] of [
          ["totp", appOriginHeader],
          ["backup-code", "origin"],
        ] as const) {
          const entered = await enter(kind, { [header]: origin });
          expect(entered.status, `${kind}: ${await entered.clone().text()}`).toBe(200);
          expect(entered.headers.get("set-auth-token")).toEqual(expect.any(String));
          expect(await entered.json()).toMatchObject({ user: { emailVerified: true } });
        }
      },
    );

    test("no other site finishes it, even when it says it is the app", async () => {
      const [origin = ""] = productOrigins(product.schemes);
      const enter = await pendingTwoStep({ [appOriginHeader]: origin });
      for (const [headers, code] of [
        [{}, "MISSING_OR_NULL_ORIGIN"],
        [{ origin: "https://elsewhere.example", [appOriginHeader]: origin }, "INVALID_ORIGIN"],
      ] as const) {
        const refused = await enter("totp", headers);
        expect(refused.status).toBe(403);
        expect(await refused.json()).toMatchObject({ code });
      }
    });
  });
}

export function testServerRules(
  product: ServerProduct,
  {
    fileInServer,
    openApiDocument,
    appleAppIds,
    credentialHosts,
    ownPages,
    jobsRunEvery,
    createTestApp,
  }: {
    fileInServer: string;
    openApiDocument: () => unknown;
    appleAppIds: Readonly<Record<string, string>>;
    credentialHosts: readonly string[];
    ownPages: readonly string[];
    jobsRunEvery: number;
    createTestApp: (overrides: TestServerOverrides) => Promise<Server>;
  },
) {
  testAccountServerRules(product, {
    fileInServer,
    openApiDocument,
    createTestApp: () => createTestApp({}),
  });

  test("every deployed Worker runs its jobs, answers its own pages and signs in its own iPhone app, and production reports its errors", () => {
    const environments = workerEnvironments(fileInServer);
    expect(environments.find(({ env }) => env === "production")?.vars.POSTHOG_KEY).toMatch(/^phc_/);
    for (const worker of environments) {
      const { env, crons, hosts, vars } = worker;
      expect(crons, env).not.toEqual([]);
      const [, team, bundleId] = /^(\w+)\.(.+)$/.exec(appleAppIds[env] ?? "") ?? [];
      expect(vars).toMatchObject({ APPLE_TEAM_ID: team, APPLE_APP_BUNDLE_ID: bundleId });
      const credentials = hosts.filter((host) => credentialHosts.includes(host));
      expect(credentials, env).not.toEqual([]);
      for (const host of credentials) {
        const unanswered = [appleAppSiteAssociationPath, ...ownPages].filter(
          (path) => !worker.answers(host, path),
        );
        expect(unanswered, host).toEqual([]);
      }
    }
  });

  testSubscriptionRoutes(() =>
    createTestApp({ appVersion: { version: "2.0.0", minimum: "2.0.0" } }),
  );

  describe("trial reminders", () => {
    let database: Awaited<ReturnType<typeof testDatabase<JobServices["db"]>>>;
    beforeAll(async () => {
      database = await testDatabase(fileInServer);
    });
    afterAll(() => database.dispose());
    testTrialReminders("the reminder before the free week ends", () => ({
      db: database.db,
      email: productTrialEmail(product, "https://example.test"),
      step: jobsRunEvery,
      clear: () => database.clear(),
    }));
  });
}
