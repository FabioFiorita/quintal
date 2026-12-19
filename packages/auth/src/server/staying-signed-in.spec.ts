import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import {
  appOriginHeader,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "../contracts/schemas.ts";
import { resetToken } from "../testing/account-client.ts";
import { testIdentityProviders } from "../testing/identity-providers.ts";
import { authenticatorCode } from "../testing/index.ts";
import {
  createAuthTestServer,
  testOrigin,
  testPhoneOrigin,
  testSocialProviders,
} from "./testing.ts";

let server: Awaited<ReturnType<typeof createAuthTestServer>>;
const providers = await testIdentityProviders({
  audiences: {
    apple: testSocialProviders.apple.appBundleIdentifier,
    google: testSocialProviders.google.clientId,
  },
});

const ana = { email: "ana@example.com", password: "correct horse battery" };
const browser = { origin: testOrigin };
const app = {
  origin: testPhoneOrigin,
  [appOriginHeader]: testPhoneOrigin,
  [tokenSessionHeader]: "true",
};
type Headers = Record<string, string>;

beforeAll(async () => {
  vi.stubGlobal("fetch", providers.fetch(globalThis.fetch));
  server = await createAuthTestServer();
});

beforeEach(() => server.reset());
afterEach(() => vi.useRealTimers());
afterAll(async () => {
  await server?.dispose();
  vi.unstubAllGlobals();
});

async function call(path: string, headers: Headers, init: RequestInit = {}) {
  const response = await server.fetch(`${testOrigin}/api/auth${path}`, { ...init, headers });
  expect(response.status, path).toBe(200);
  if (!(tokenSessionHeader in headers) || "cookie" in headers)
    await expectNoToken(path, response, headers);
  return response;
}

const post = (path: string, body: unknown, headers: Headers) =>
  call(
    path,
    { "content-type": "application/json", ...headers },
    { method: "POST", body: JSON.stringify(body) },
  );

const checkSession = (headers: Headers) => call("/get-session", headers);

const tokenIn = (response: Response) => response.headers.get("set-auth-token");
const cookieIn = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
const sessionTokenIn = (cookie = "") =>
  /session_token=([^.;]+)/.exec(decodeURIComponent(cookie))?.[1] ?? [];

async function expectNoToken(path: string, response: Response, { cookie }: Headers) {
  const tokens = [sessionTokenIn(cookie), sessionTokenIn(cookieIn(response))].flat();
  const headers = [...response.headers].filter(([name]) => name !== "set-cookie");
  const readable = `${JSON.stringify(headers)} ${await response.clone().text()}`;
  for (const token of tokens) expect(readable, path).not.toContain(token);
}

const bearerIn = (response: Response) => ({ authorization: `Bearer ${tokenIn(response)}` });

const signUp = (headers: Headers) => post("/sign-up/email", { ...ana, name: "" }, headers);
const signIn = (headers: Headers) => post("/sign-in/email", ana, headers);

async function signInWith(provider: "apple" | "google", headers: Headers) {
  const token = await providers.idToken(provider, { subject: "ana", email: ana.email });
  return post("/sign-in/social", { provider, idToken: { token } }, headers);
}

async function turnOnTwoStep() {
  const bearer = { ...app, ...bearerIn(await signUp(app)) };
  const enabled = await post("/two-factor/enable", { password: ana.password }, bearer);
  const { totpURI } = (await enabled.json()) as { totpURI: string };
  await post("/two-factor/verify-totp", { code: await authenticatorCode(totpURI) }, bearer);
  return totpURI;
}

const signInPaths: [string, (headers: Headers) => Promise<Response>][] = [
  ["a new account", signUp],
  ["the password", async (headers) => (await signUp(app), signIn(headers))],
  ["Apple", (headers) => signInWith("apple", headers)],
  ["Google", (headers) => signInWith("google", headers)],
  [
    "the two-step code",
    async (headers) => {
      const link = await turnOnTwoStep();
      const asked = await signIn(headers);
      expect(tokenIn(asked)).toBeNull();
      const pending = asked.headers.get(twoFactorCookieHeader);
      return post(
        "/two-factor/verify-totp",
        { code: await authenticatorCode(link) },
        {
          ...headers,
          ...(pending ? { [twoFactorCookieHeader]: pending } : { cookie: cookieIn(asked) }),
        },
      );
    },
  ],
  [
    "a password set through the reset link",
    async (headers) => {
      await signUp(app);
      await post("/request-password-reset", { email: ana.email, redirectTo: "/reset" }, headers);
      const token = resetToken(server.lastEmail(ana.email, "reset_password")?.link ?? "");
      const newPassword = "a brand new password";
      expect(tokenIn(await post("/reset-password", { token, newPassword }, headers))).toBeNull();
      return post("/sign-in/email", { ...ana, password: newPassword }, headers);
    },
  ],
];

test.each(signInPaths)(
  "with %s, the apps get their session token and a browser gets only its cookie",
  async (_path, enter) => {
    const onApp = await enter(app);
    expect(await (await checkSession(bearerIn(onApp))).json()).toMatchObject({
      user: { email: ana.email },
    });

    await server.reset();
    const onBrowser = await enter(browser);
    expect(tokenIn(onBrowser)).toBeNull();
    expect(await (await checkSession({ cookie: cookieIn(onBrowser) })).json()).toMatchObject({
      user: { email: ana.email },
    });
  },
);

test.each([
  ["as it is", {}],
  ["from a script that claims to be an app", { [tokenSessionHeader]: "true" }],
])("a signed-in browser never reads its session token, %s", async (_case, claim) => {
  const browsing = { ...browser, ...claim, cookie: cookieIn(await signUp(browser)) };
  expect(sessionTokenIn(browsing.cookie)).toEqual(expect.any(String));
  for (const path of ["/get-session", "/list-sessions", "/signed-in-devices", "/list-accounts"]) {
    expect(await (await call(path, browsing)).json(), path).not.toBeNull();
  }
  await post("/update-user", { name: "Ana" }, browsing);
  const changed = await post(
    "/change-password",
    {
      currentPassword: ana.password,
      newPassword: "a brand new password",
      revokeOtherSessions: true,
    },
    browsing,
  );
  expect(await signedIn({ cookie: cookieIn(changed) })).toBe(true);
});

const day = 24 * 60 * 60 * 1000;

function clock() {
  const start = Date.parse("2026-01-01T12:00:00Z");
  vi.useFakeTimers({ toFake: ["Date"], now: start });
  return (days: number) => vi.setSystemTime(start + days * day);
}

const signedIn = async (headers: Headers) => (await (await checkSession(headers)).json()) !== null;

test("stays signed in for 90 days without use, counted again from each return", async () => {
  const goToDay = clock();
  const phone = bearerIn(await signUp(app));
  goToDay(89);
  expect(await signedIn(phone)).toBe(true);
  goToDay(89 + 89);
  expect(await signedIn(phone)).toBe(true);
  goToDay(89 + 89 + 91);
  expect(await signedIn(phone)).toBe(false);
});

test("a browser keeps its cookie for another 90 days, even when its data is asked for first", async () => {
  const goToDay = clock();
  const web = { cookie: cookieIn(await signUp(browser)) };
  goToDay(89);
  const request = new Request(`${testOrigin}/api/lists`, { headers: web });
  expect(await server.accountId(request)).toEqual(expect.any(String));
  const renewed = await checkSession(web);
  expect(renewed.headers.get("set-cookie")).toContain(`Max-Age=${90 * 24 * 60 * 60}`);
  expect(tokenIn(renewed)).toBeNull();
});

test("an app that only asks for its data stays signed in too", async () => {
  const goToDay = clock();
  const phone = bearerIn(await signUp(app));
  goToDay(89);
  const request = new Request(`${testOrigin}/api/lists`, { headers: phone });
  expect(await server.accountId(request)).toEqual(expect.any(String));
  goToDay(89 + 89);
  expect(await signedIn(phone)).toBe(true);
});
