import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { SocialIdentity } from "../client/adapters/local.ts";
import { appOriginHeader, tokenSessionHeader, type SocialProvider } from "../contracts/schemas.ts";
import { testIdentityProviders } from "../testing/identity-providers.ts";
import {
  createAuthTestServer,
  testAppleSigningKey,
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
  authorizationCode?: string,
) {
  return server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin, ...headers },
    body: JSON.stringify({ provider, idToken: { token, nonce }, authorizationCode }),
  });
}

const phone = {
  [tokenSessionHeader]: "true",
  [appOriginHeader]: testPhoneOrigin,
  origin: testPhoneOrigin,
};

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

  test("accepts the iPhone app's own Google client ID", async () => {
    const token = await providers.idToken("google", google, {
      aud: testSocialProviders.google.iosClientId,
    });
    expect((await signIn("google", token)).status).toBe(200);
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

const decodeJson = (part: string) =>
  JSON.parse(atob(part.replaceAll("-", "+").replaceAll("_", "/"))) as Record<string, unknown>;

async function verifiedClientSecret(secret: string) {
  const [header = "", claims = "", signature = ""] = secret.split(".");
  const signed = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    testAppleSigningKey,
    Uint8Array.from(atob(signature.replaceAll("-", "+").replaceAll("_", "/")), (character) =>
      character.charCodeAt(0),
    ),
    new TextEncoder().encode(`${header}.${claims}`),
  );
  expect(signed, "Apple only accepts a client secret our key signed").toBe(true);
  return { header: decodeJson(header), claims: decodeJson(claims) };
}

async function expectClientSecretFor(clientId: string, secret: string | undefined) {
  const { header, claims } = await verifiedClientSecret(secret ?? "");
  expect(header).toEqual({ alg: "ES256", kid: testSocialProviders.apple.keyId });
  expect(claims).toMatchObject({
    iss: testSocialProviders.apple.teamId,
    sub: clientId,
    aud: "https://appleid.apple.com",
  });
  expect(Number(claims.exp) - Number(claims.iat)).toBe(300);
}

async function deleteAccount(headers: Record<string, string>) {
  const response = await server.fetch(`${testOrigin}/api/auth/delete-user`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin, ...headers },
    body: "{}",
  });
  expect(response.status).toBe(200);
}

const appleCalls = (path: "token" | "revoke") =>
  providers.appleRequests().filter(({ url }) => url === `https://appleid.apple.com/auth/${path}`);

describe("Apple token revocation when an account is deleted (App Store 5.1.1(v))", () => {
  const app = testSocialProviders.apple.appBundleIdentifier;

  beforeEach(() => providers.forgetAppleRequests());

  async function signInOnIPhone(code = providers.authorizationCode(relay)) {
    const response = await signIn(
      "apple",
      await providers.idToken("apple", relay),
      phone,
      undefined,
      code,
    );
    expect(response.status).toBe(200);
    return { authorization: `Bearer ${response.headers.get("set-auth-token")}` };
  }

  test("trades the iPhone's authorization code for a refresh token kept on the Apple account", async () => {
    await signInOnIPhone();
    const [exchange, ...more] = appleCalls("token");
    expect(more).toEqual([]);
    expect(exchange?.form).toMatchObject({ client_id: app, grant_type: "authorization_code" });
    await expectClientSecretFor(app, exchange?.form.client_secret);
    expect(await server.providerTokens("apple")).toMatchObject({
      refreshToken: `apple-refresh-${relay.subject}`,
    });
  });

  test("deleting the account revokes Apple's refresh token before the account goes", async () => {
    const session = await signInOnIPhone();
    await deleteAccount(session);
    const [revoke, ...more] = appleCalls("revoke");
    expect(more).toEqual([]);
    expect(revoke?.form).toMatchObject({
      client_id: app,
      token: `apple-refresh-${relay.subject}`,
      token_type_hint: "refresh_token",
    });
    await expectClientSecretFor(app, revoke?.form.client_secret);
    expect(await server.rowsIn("user")).toBe(0);
  });

  test("revokes a token Apple issued to the web sign-in with the web client ID", async () => {
    const started = await server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: testOrigin },
      body: JSON.stringify({ provider: "apple", callbackURL: "/", disableRedirect: true }),
    });
    const { url } = (await started.json()) as { url: string };
    const state = new URL(url).searchParams.get("state") ?? "";
    const callback = await server.fetch(`${testOrigin}/api/auth/callback/apple`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://appleid.apple.com",
        cookie: cookieFrom(started),
      },
      body: new URLSearchParams({ code: providers.authorizationCode(relay), state }),
    });
    const signedIn = await server.fetch(callback.headers.get("location") ?? "", {
      headers: { cookie: cookieFrom(started) },
    });
    expect(signedIn.headers.get("location") ?? callback.headers.get("location")).not.toContain(
      "error",
    );
    const cookie = [cookieFrom(started), cookieFrom(callback), cookieFrom(signedIn)]
      .filter(Boolean)
      .join("; ");
    const [exchange] = appleCalls("token");
    await expectClientSecretFor(testSocialProviders.apple.clientId, exchange?.form.client_secret);
    expect((await server.providerTokens("apple"))?.refreshToken).toBe(
      `apple-refresh-${relay.subject}`,
    );
    await deleteAccount({ cookie });
    const [revoke] = appleCalls("revoke");
    expect(revoke?.form.client_id).toBe(testSocialProviders.apple.clientId);
    await expectClientSecretFor(testSocialProviders.apple.clientId, revoke?.form.client_secret);
  });

  test("a sign-in that returns to an app's address never carries the session in that address", async () => {
    const started = await server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: testPhoneOrigin },
      body: JSON.stringify({
        provider: "apple",
        callbackURL: `${testPhoneOrigin}signed-in`,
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
        code: providers.authorizationCode(relay),
        state: new URL(url).searchParams.get("state") ?? "",
      }),
    });
    const landing = await server.fetch(callback.headers.get("location") ?? "", {
      headers: { cookie: cookieFrom(started) },
    });
    const location = landing.headers.get("location") ?? "";
    expect(location.startsWith(`${testPhoneOrigin}signed-in`)).toBe(true);
    expect(await server.rowsIn("session")).toBe(1);
    expect(new URL(location).searchParams.has("cookie")).toBe(false);
    expect(location).not.toContain("session_token");
  });

  test("a web sign-in the person cancels at Apple returns to the page they started from", async () => {
    const started = await server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: testOrigin },
      body: JSON.stringify({
        provider: "apple",
        callbackURL: "/app/",
        errorCallbackURL: "/app/sign-in",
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
        error: "user_cancelled_authorize",
        state: new URL(url).searchParams.get("state") ?? "",
      }),
    });
    const landing = await server.fetch(callback.headers.get("location") ?? "", {
      headers: { cookie: cookieFrom(started) },
    });
    const location = new URL(landing.headers.get("location") ?? "", testOrigin);
    expect(location.pathname).toBe("/app/sign-in");
    expect(await server.rowsIn("session")).toBe(0);
  });

  test("signs the person in without a refresh token when Apple refuses the code", async () => {
    await signInOnIPhone("a-code-apple-never-issued");
    expect((await server.providerTokens("apple"))?.refreshToken).toBeNull();
  });

  test("keeps no refresh token from a code that belongs to another Apple account", async () => {
    await signInOnIPhone(providers.authorizationCode({ ...relay, subject: "000999.someone" }));
    expect((await server.providerTokens("apple"))?.refreshToken).toBeNull();
  });

  test("deleting the account goes ahead when Apple can't revoke the token", async () => {
    const session = await signInOnIPhone();
    providers.refuseAppleRevoke();
    await deleteAccount(session);
    expect(appleCalls("revoke")).toHaveLength(1);
    expect(await server.rowsIn("user")).toBe(0);
  });

  test.each([
    [
      "a password account",
      async () => {
        const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: testOrigin },
          body: JSON.stringify({
            email: "ana@example.com",
            password: "correct horse battery",
            name: "",
          }),
        });
        expect(response.status).toBe(200);
        return { cookie: cookieFrom(response) };
      },
    ],
    [
      "a Google account",
      async () => ({
        cookie: cookieFrom(await signIn("google", await providers.idToken("google", google))),
      }),
    ],
    ["an Apple account whose code Apple refused", async () => signInOnIPhone("no-code")],
  ])("deleting %s asks nothing of Apple", async (_case, signedIn) => {
    await deleteAccount(await signedIn());
    expect(appleCalls("revoke")).toEqual([]);
    expect(await server.rowsIn("user")).toBe(0);
  });

  test("matches the nonce Apple signed as a SHA-256 hash of the one the app kept", async () => {
    const raw = "a-raw-nonce-the-app-kept";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    const hashed = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    const token = await providers.idToken("apple", relay, { nonce: hashed });
    expect((await signIn("apple", token, phone, raw)).status).toBe(200);
  });
});

test("a private key that doesn't sign turns Sign in with Apple off and leaves the rest working", async () => {
  const broken = await createAuthTestServer({
    socialSignIn: {
      ...testSocialProviders,
      apple: { ...testSocialProviders.apple, privateKey: "not-a-private-key" },
    },
  });
  try {
    const appleSignIn = await broken.fetch(`${testOrigin}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: testOrigin },
      body: JSON.stringify({
        provider: "apple",
        idToken: { token: await providers.idToken("apple", relay) },
      }),
    });
    expect(appleSignIn.status).toBe(404);
    const googleSignIn = await broken.fetch(`${testOrigin}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: testOrigin },
      body: JSON.stringify({
        provider: "google",
        idToken: { token: await providers.idToken("google", google) },
      }),
    });
    expect(googleSignIn.status).toBe(200);
  } finally {
    await broken.dispose();
  }
});
