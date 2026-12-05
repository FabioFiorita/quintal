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
const strangers = await testIdentityProviders({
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

beforeEach(async () => server.reset());

const relay: SocialIdentity = {
  subject: "001234.apple-subject",
  email: "x7k2p9q4mz@privaterelay.appleid.com",
  privateEmail: true,
};
const google: SocialIdentity = { subject: "108765432109876543210", email: "ana@example.com" };

function signIn(
  provider: SocialProvider,
  token: string,
  headers: Record<string, string> = {},
  nonce?: string,
) {
  return server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin, ...headers },
    body: JSON.stringify({ provider, idToken: { token, nonce } }),
  });
}

async function sessionFor(headers: Record<string, string>) {
  const response = await server.fetch(`${testOrigin}/api/auth/get-session`, { headers });
  const body: { user: { id: string; email: string; emailVerified: boolean } } | null =
    await response.json();
  return body?.user ?? null;
}

const cookieFrom = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

describe("ACC-1 Sign in with Apple", () => {
  test("a Hide My Email token opens a confirmed account on the web, and again later", async () => {
    const first = await signIn("apple", await providers.idToken("apple", relay));
    expect(first.status).toBe(200);
    const account = await sessionFor({ cookie: cookieFrom(first) });
    expect(account).toMatchObject({ email: relay.email, emailVerified: true });
    const second = await signIn("apple", await providers.idToken("apple", relay));
    expect((await sessionFor({ cookie: cookieFrom(second) }))?.id).toBe(account?.id);
    expect(await server.rowsIn("user")).toBe(1);
    expect(await server.rowsIn("account")).toBe(1);
    expect(server.lastEmail(relay.email, "verify_email")).toBeUndefined();
  });

  test("the phone gets a session token instead of a cookie", async () => {
    const response = await signIn("apple", await providers.idToken("apple", relay), {
      [tokenSessionHeader]: "true",
      [appOriginHeader]: testPhoneOrigin,
      origin: testPhoneOrigin,
    });
    const token = response.headers.get("set-auth-token");
    expect(token).toEqual(expect.any(String));
    expect(await sessionFor({ authorization: `Bearer ${token}` })).toMatchObject({
      email: relay.email,
    });
  });

  test("accepts the web sign-in's client ID as well as the app's", async () => {
    const token = await providers.idToken("apple", relay, {
      aud: testSocialProviders.apple.clientId,
    });
    expect((await signIn("apple", token)).status).toBe(200);
  });

  test.each([
    ["another app", { aud: "com.someone.else" }],
    ["another issuer", { iss: "https://accounts.google.com" }],
    ["an expired token", { iat: 1_700_000_000, exp: 1_700_000_600 }],
  ])("refuses a token meant for %s", async (_case, changes) => {
    const response = await signIn("apple", await providers.idToken("apple", relay, changes));
    expect(response.status).toBe(401);
    expect(await server.rowsIn("user")).toBe(0);
  });

  test("checks the nonce the app asked Apple to sign", async () => {
    const token = await providers.idToken("apple", relay, { nonce: "a-fresh-nonce" });
    expect((await signIn("apple", token, {}, "another-nonce")).status).toBe(401);
    expect((await signIn("apple", token, {}, "a-fresh-nonce")).status).toBe(200);
  });

  test("refuses a token Apple didn't sign", async () => {
    const response = await signIn("apple", await strangers.idToken("apple", relay));
    expect(response.status).toBe(401);
    expect(await server.rowsIn("session")).toBe(0);
  });
});

describe("ACC-2 Sign in with Google", () => {
  test("a Google token opens an account, and again later", async () => {
    const first = await signIn("google", await providers.idToken("google", google));
    expect(first.status).toBe(200);
    const account = await sessionFor({ cookie: cookieFrom(first) });
    expect(account).toMatchObject({ email: google.email, emailVerified: true });
    const second = await signIn("google", await providers.idToken("google", google));
    expect((await sessionFor({ cookie: cookieFrom(second) }))?.id).toBe(account?.id);
    expect(await server.rowsIn("user")).toBe(1);
  });

  test("an address Google hasn't confirmed stays unconfirmed and gets the link", async () => {
    const unconfirmed = { ...google, emailVerified: false };
    const response = await signIn("google", await providers.idToken("google", unconfirmed));
    expect(await sessionFor({ cookie: cookieFrom(response) })).toMatchObject({
      emailVerified: false,
    });
    expect(server.lastEmail(google.email, "verify_email")).toBeDefined();
  });

  test("refuses a token meant for another app", async () => {
    const token = await providers.idToken("google", google, { aud: "someone-else" });
    expect((await signIn("google", token)).status).toBe(401);
    expect(await server.rowsIn("user")).toBe(0);
  });
});

test("tidies the provider's name to fit a display name, or leaves it empty", async () => {
  const tidy = await signIn(
    "google",
    await providers.idToken("google", { ...google, name: "  Ana \t Maria " }),
  );
  expect((await tidy.json()) as unknown).toMatchObject({ user: { name: "Ana Maria" } });
  const long = await signIn(
    "google",
    await providers.idToken("google", {
      subject: "another-google-subject",
      email: "long@example.com",
      name: "a".repeat(61),
    }),
  );
  expect((await long.json()) as unknown).toMatchObject({ user: { name: "" } });
});

test("slows down repeated social sign-ins", async () => {
  server.blocked.authAttempts = true;
  const response = await signIn("google", await providers.idToken("google", google));
  expect(response.status).toBe(429);
});
