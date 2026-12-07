import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { SocialIdentity } from "../client/adapters/local.ts";
import { appOriginHeader, tokenSessionHeader, type SocialProvider } from "../contracts/schemas.ts";
import { testIdentityProviders } from "../testing/identity-providers.ts";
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

beforeAll(async () => {
  vi.stubGlobal("fetch", providers.fetch(globalThis.fetch));
  server = await createAuthTestServer();
});

afterAll(async () => {
  await server?.dispose();
  vi.unstubAllGlobals();
});

beforeEach(async () => {
  providers.forgetAppleRequests();
  await server.reset();
});

const email = "ana@example.com";
const google: SocialIdentity = { subject: "108765432109876543210", email };
const appleShared: SocialIdentity = { subject: "001234.apple-shared", email };
const appleHidden: SocialIdentity = {
  subject: "001234.apple-hidden",
  email: "x7k2p9q4mz@privaterelay.appleid.com",
  privateEmail: true,
};
const web = { "content-type": "application/json", origin: testOrigin };
const phone = {
  "content-type": "application/json",
  [tokenSessionHeader]: "true",
  [appOriginHeader]: testPhoneOrigin,
  origin: testPhoneOrigin,
};

const cookieFrom = (...responses: Response[]) =>
  responses
    .flatMap((response) => response.headers.getSetCookie())
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

async function signIn(provider: SocialProvider, identity: SocialIdentity, headers = web) {
  return server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      provider,
      idToken: { token: await providers.idToken(provider, identity) },
    }),
  });
}

async function onPhone(provider: SocialProvider, identity: SocialIdentity) {
  const response = await signIn(provider, identity, phone);
  expect(response.status).toBe(200);
  return { ...phone, authorization: `Bearer ${response.headers.get("set-auth-token")}` };
}

function signUp() {
  return server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: web,
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
}

async function add(
  headers: Record<string, string>,
  provider: SocialProvider,
  identity: SocialIdentity,
  authorizationCode?: string,
) {
  return server.fetch(`${testOrigin}/api/auth/link-social`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      provider,
      idToken: { token: await providers.idToken(provider, identity) },
      authorizationCode,
    }),
  });
}

async function methodsOf(headers: Record<string, string>) {
  const response = await server.fetch(`${testOrigin}/api/auth/list-accounts`, { headers });
  const accounts = (await response.json()) as { providerId: string }[];
  return accounts.map(({ providerId }) => providerId).sort();
}

async function emailOf(headers: Record<string, string>) {
  const response = await server.fetch(`${testOrigin}/api/auth/get-session`, { headers });
  return ((await response.json()) as { user: { email: string } } | null)?.user.email;
}

const counts = async () => ({
  users: await server.rowsIn("user"),
  methods: await server.rowsIn("account"),
});

describe("signing in while signed out works as before this screen existed", () => {
  // Adding a way to sign in from Account must not loosen what a signed-out person can do. A
  // setting that lets Google open an account whose own email nobody confirmed fails the third row.
  test.each([
    {
      first: "Apple with the same email",
      start: () => signIn("apple", appleShared),
      then: () => signIn("google", google),
      status: 200,
      after: { users: 1, methods: 2 },
    },
    {
      first: "Apple with Hide My Email",
      start: () => signIn("apple", appleHidden),
      then: () => signIn("google", google),
      status: 200,
      after: { users: 2, methods: 2 },
    },
    {
      first: "a password whose email isn't confirmed",
      start: () => signUp(),
      then: () => signIn("google", google),
      status: 401,
      after: { users: 1, methods: 1 },
    },
    {
      first: "Google",
      start: () => signIn("google", google),
      then: () => signUp(),
      status: 422,
      after: { users: 1, methods: 1 },
    },
    {
      first: "Google",
      start: () => signIn("google", google),
      then: () => signIn("apple", appleShared),
      status: 200,
      after: { users: 1, methods: 2 },
    },
  ])("an account made with $first, then a sign-in with the same address", async (row) => {
    expect((await row.start()).status).toBe(200);
    expect((await row.then()).status).toBe(row.status);
    expect(await counts()).toEqual(row.after);
  });

  test("Google opens a password account once its email is confirmed", async () => {
    await signUp();
    await server.fetch(server.lastEmail(email, "verify_email")?.link ?? "");
    expect((await signIn("google", google)).status).toBe(200);
    expect(await counts()).toEqual({ users: 1, methods: 2 });
  });
});

describe("adding a way to sign in from Account", () => {
  test("adds Google to a Hide My Email account, and the account keeps its own email", async () => {
    const session = await onPhone("apple", appleHidden);
    expect((await add(session, "google", google)).status).toBe(200);
    expect(await methodsOf(session)).toEqual(["apple", "google"]);
    expect(await emailOf(session)).toBe(appleHidden.email);
    const later = await signIn("google", google);
    expect(await emailOf({ cookie: cookieFrom(later) })).toBe(appleHidden.email);
    expect(await counts()).toEqual({ users: 1, methods: 2 });
  });

  test("refuses a Google identity that has its own account, and merges nothing", async () => {
    const apple = await onPhone("apple", appleHidden);
    const second = await onPhone("google", google);
    const refused = await add(apple, "google", google);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "SOCIAL_ACCOUNT_ALREADY_LINKED" });
    expect(await methodsOf(apple)).toEqual(["apple"]);
    expect(await methodsOf(second)).toEqual(["google"]);
    expect(await counts()).toEqual({ users: 2, methods: 2 });
  });

  test("only a signed-in account can add one", async () => {
    const response = await add(phone, "google", google);
    expect(response.status).toBe(401);
    expect(await counts()).toEqual({ users: 0, methods: 0 });
  });

  test("refuses a token that doesn't check out", async () => {
    const session = await onPhone("google", google);
    const token = await providers.idToken("apple", appleHidden, { aud: "com.someone.else" });
    const response = await server.fetch(`${testOrigin}/api/auth/link-social`, {
      method: "POST",
      headers: session,
      body: JSON.stringify({ provider: "apple", idToken: { token } }),
    });
    expect(response.status).toBe(401);
    expect(await methodsOf(session)).toEqual(["google"]);
  });

  test("slows down repeated attempts", async () => {
    const session = await onPhone("google", google);
    server.blocked.authAttempts = true;
    expect((await add(session, "apple", appleHidden)).status).toBe(429);
  });

  const appleCalls = (path: "token" | "revoke") =>
    providers.appleRequests().filter(({ url }) => url === `https://appleid.apple.com/auth/${path}`);

  test("Apple added on the phone is revoked on Delete account, like Apple used from the start", async () => {
    const session = await onPhone("google", google);
    const code = providers.authorizationCode(appleHidden);
    expect((await add(session, "apple", appleHidden, code)).status).toBe(200);
    expect(await server.providerTokens("apple")).toMatchObject({
      refreshToken: `apple-refresh-${appleHidden.subject}`,
    });
    const deleted = await server.fetch(`${testOrigin}/api/auth/delete-user`, {
      method: "POST",
      headers: session,
      body: "{}",
    });
    expect(deleted.status).toBe(200);
    const [revoke, ...more] = appleCalls("revoke");
    expect(more).toEqual([]);
    expect(revoke?.form).toMatchObject({ token: `apple-refresh-${appleHidden.subject}` });
  });

  test("keeps no refresh token from a code that belongs to another Apple account", async () => {
    const session = await onPhone("google", google);
    const stranger = providers.authorizationCode({ ...appleHidden, subject: "000999.someone" });
    expect((await add(session, "apple", appleHidden, stranger)).status).toBe(200);
    expect((await server.providerTokens("apple"))?.refreshToken).toBeNull();
  });

  async function addInBrowser(identity: SocialIdentity) {
    const signedIn = await signIn("google", google);
    const session = cookieFrom(signedIn);
    const started = await server.fetch(`${testOrigin}/api/auth/link-social`, {
      method: "POST",
      headers: { ...web, cookie: session },
      body: JSON.stringify({
        provider: "apple",
        callbackURL: "/app/account",
        errorCallbackURL: "/app/account?adding=apple",
        disableRedirect: true,
      }),
    });
    const { url } = (await started.json()) as { url: string };
    const callback = await server.fetch(`${testOrigin}/api/auth/callback/apple`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://appleid.apple.com",
        cookie: cookieFrom(started),
      },
      body: new URLSearchParams({
        code: providers.authorizationCode(identity),
        state: new URL(url).searchParams.get("state") ?? "",
      }),
    });
    const landing = await server.fetch(callback.headers.get("location") ?? "", {
      headers: { cookie: cookieFrom(started) },
    });
    const back = new URL(landing.headers.get("location") ?? "", testOrigin);
    return { back, session: { cookie: session } };
  }

  test("in the browser, Apple added from Account returns to Account and is revoked on Delete account", async () => {
    const { back, session } = await addInBrowser(appleHidden);
    expect(`${back.pathname}${back.search}`).toBe("/app/account");
    expect(await methodsOf(session)).toEqual(["apple", "google"]);
    expect(await emailOf(session)).toBe(email);
    await server.fetch(`${testOrigin}/api/auth/delete-user`, {
      method: "POST",
      headers: { ...web, ...session },
      body: "{}",
    });
    expect(appleCalls("revoke")[0]?.form).toMatchObject({
      token: `apple-refresh-${appleHidden.subject}`,
    });
  });

  test("in the browser, an Apple identity with its own account returns with the reason", async () => {
    await onPhone("apple", appleHidden);
    const { back, session } = await addInBrowser(appleHidden);
    expect(back.pathname).toBe("/app/account");
    expect(back.searchParams.get("adding")).toBe("apple");
    expect(back.searchParams.get("error")).toBe("account_already_linked_to_different_user");
    expect(await methodsOf(session)).toEqual(["google"]);
  });
});
