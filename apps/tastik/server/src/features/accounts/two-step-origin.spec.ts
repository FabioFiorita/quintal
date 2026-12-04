import {
  appOriginHeader,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "@quintal/auth/contracts";
import { phoneOrigins } from "@tastik/contracts";
import { authenticatorCode } from "@quintal/auth/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { desktopOrigin } from "../../app.ts";

const ada = { email: "ada@example.com", password: "correct horse battery" };
const [phoneOrigin = ""] = phoneOrigins;
const phone = { [tokenSessionHeader]: "true", [appOriginHeader]: phoneOrigin };
let server: Awaited<ReturnType<typeof createTestApp>>;
let authenticatorLink = "";
let backupCodes: string[] = [];

beforeAll(async () => {
  server = await createTestApp();
});

afterAll(async () => server?.dispose());

async function post(path: string, body: unknown, headers: Record<string, string>) {
  return server.fetch(`http://tastik.test/api/auth${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  await server.reset();
  const signUp = await post("/sign-up/email", { ...ada, name: "" }, phone);
  const bearer = { ...phone, authorization: `Bearer ${signUp.headers.get("set-auth-token")}` };
  const enabled = await post("/two-factor/enable", { password: ada.password }, bearer);
  ({ totpURI: authenticatorLink, backupCodes } = (await enabled.json()) as {
    totpURI: string;
    backupCodes: string[];
  });
  const code = await authenticatorCode(authenticatorLink);
  expect((await post("/two-factor/verify-totp", { code }, bearer)).status).toBe(200);
});

type Code = "authenticator" | "backup";

async function enterCode(headers: Record<string, string>, kind: Code = "authenticator") {
  const signIn = await post("/sign-in/email", ada, phone);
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

const codes: Code[] = ["authenticator", "backup"];

test("the phone and the desktop app finish two-step sign-in with either kind of code", async () => {
  const apps: Record<string, string>[] = [
    { [appOriginHeader]: phoneOrigin },
    { origin: desktopOrigin },
  ];
  for (const headers of apps) {
    for (const kind of codes) {
      const response = await enterCode(headers, kind);
      expect(response.status, `${kind}: ${await response.clone().text()}`).toBe(200);
      expect(response.headers.get("set-auth-token")).toEqual(expect.any(String));
    }
  }
});

test("a two-step code from no app or site is refused, with the origin check on in tests", async () => {
  for (const kind of codes) {
    const response = await enterCode({}, kind);
    expect(response.status, kind).toBe(403);
    expect(await response.json()).toMatchObject({ code: "MISSING_OR_NULL_ORIGIN" });
  }
});

test("another site can't pass as the phone app", async () => {
  const response = await enterCode({
    origin: "https://elsewhere.example",
    [appOriginHeader]: phoneOrigin,
  });
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: "INVALID_ORIGIN" });
});

test("the answer that asks for a code hands out no session token", async () => {
  for (const headers of [phone, { origin: testOrigin }]) {
    const signIn = await post("/sign-in/email", ada, headers);
    expect(await signIn.json()).toMatchObject({ twoFactorRedirect: true });
    expect(signIn.headers.get("set-auth-token")).toBeNull();
  }
});
