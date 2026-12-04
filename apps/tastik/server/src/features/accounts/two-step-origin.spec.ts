import {
  appOriginHeader,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "@quintal/auth/contracts";
import { phoneOrigins } from "@tastik/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { authenticatorCode, createTestApp } from "../../../testing.ts";
import { desktopOrigin } from "../../app.ts";

const ada = { email: "ada@example.com", password: "correct horse battery" };
const [phoneOrigin = ""] = phoneOrigins;
const phone = { [tokenSessionHeader]: "true", [appOriginHeader]: phoneOrigin };
let server: Awaited<ReturnType<typeof createTestApp>>;
let authenticatorLink = "";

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
  authenticatorLink = ((await enabled.json()) as { totpURI: string }).totpURI;
  const code = await authenticatorCode(authenticatorLink);
  expect((await post("/two-factor/verify-totp", { code }, bearer)).status).toBe(200);
});

async function enterCode(headers: Record<string, string>) {
  const signIn = await post("/sign-in/email", ada, phone);
  const pending = signIn.headers.get(twoFactorCookieHeader) ?? "";
  expect(pending).toMatch(/better-auth\.two_factor=/);
  const code = await authenticatorCode(authenticatorLink);
  return post(
    "/two-factor/verify-totp",
    { code },
    { [tokenSessionHeader]: "true", [twoFactorCookieHeader]: pending, ...headers },
  );
}

test("the phone and the desktop app finish two-step sign-in with a valid code", async () => {
  const apps: Record<string, string>[] = [
    { [appOriginHeader]: phoneOrigin },
    { origin: desktopOrigin },
  ];
  for (const headers of apps) {
    const response = await enterCode(headers);
    expect(response.status, await response.clone().text()).toBe(200);
  }
});

test("a two-step code from no app or site is refused, with the origin check on in tests", async () => {
  const response = await enterCode({});
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: "MISSING_OR_NULL_ORIGIN" });
});

test("another site can't pass as the phone app", async () => {
  const response = await enterCode({
    origin: "https://elsewhere.example",
    [appOriginHeader]: phoneOrigin,
  });
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: "INVALID_ORIGIN" });
});
