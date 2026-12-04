import { phoneOrigins } from "@capshug/contracts";
import {
  appOriginHeader,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "@quintal/auth/contracts";
import { authenticatorCode } from "@quintal/auth/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const ana = { email: "ana@example.com", password: "correct horse battery" };
let server: Awaited<ReturnType<typeof createTestApp>>;
let authenticatorLink = "";
let backupCodes: string[] = [];

beforeAll(async () => {
  server = await createTestApp();
});

afterAll(async () => server?.dispose());

async function post(path: string, body: unknown, headers: Record<string, string>) {
  return server.fetch(`${testOrigin}/api/auth${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  await server.reset();
  const tokens = { [tokenSessionHeader]: "true" };
  const signUp = await post("/sign-up/email", { ...ana, name: "" }, tokens);
  const bearer = { ...tokens, authorization: `Bearer ${signUp.headers.get("set-auth-token")}` };
  const enabled = await post("/two-factor/enable", { password: ana.password }, bearer);
  ({ totpURI: authenticatorLink, backupCodes } = (await enabled.json()) as {
    totpURI: string;
    backupCodes: string[];
  });
  const code = await authenticatorCode(authenticatorLink);
  expect((await post("/two-factor/verify-totp", { code }, bearer)).status).toBe(200);
});

type Code = "authenticator" | "backup";

async function enterCode(headers: Record<string, string>, kind: Code = "authenticator") {
  const signIn = await post("/sign-in/email", ana, { [tokenSessionHeader]: "true" });
  const pending = signIn.headers.get(twoFactorCookieHeader) ?? "";
  expect(pending).toMatch(/better-auth\.two_factor=/);
  const [path, code] =
    kind === "authenticator"
      ? ["/two-factor/verify-totp", await authenticatorCode(authenticatorLink)]
      : ["/two-factor/verify-backup-code", backupCodes.shift()];
  return post(
    path,
    { code },
    { [tokenSessionHeader]: "true", [twoFactorCookieHeader]: pending, ...headers },
  );
}

test("every phone build finishes two-step sign-in with either kind of code", async () => {
  for (const origin of phoneOrigins) {
    for (const kind of ["authenticator", "backup"] as const) {
      const response = await enterCode({ [appOriginHeader]: origin }, kind);
      expect(response.status, `${origin} ${kind}: ${await response.clone().text()}`).toBe(200);
      expect(response.headers.get("set-auth-token")).toEqual(expect.any(String));
    }
  }
});

test("a two-step code from no app or site is refused", async () => {
  const response = await enterCode({});
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: "MISSING_OR_NULL_ORIGIN" });
});

test("another site can't pass as the phone app", async () => {
  const [origin = ""] = phoneOrigins;
  const response = await enterCode({
    origin: "https://elsewhere.example",
    [appOriginHeader]: origin,
  });
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: "INVALID_ORIGIN" });
});
