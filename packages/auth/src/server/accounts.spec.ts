import { afterAll, beforeEach, expect, test } from "vitest";
import { tokenSessionHeader, twoFactorCookieHeader } from "../contracts/schemas.ts";
import { authenticatorCode } from "../testing/authenticator-code.ts";
import { createAuthTestServer, testOrigin } from "./testing.ts";

const server = await createAuthTestServer();
afterAll(() => server.dispose());
beforeEach(() => server.reset());

const ana = { email: "ana@example.com", password: "correct horse battery" };

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return server.fetch(`${testOrigin}/api/auth${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true", ...headers },
    body: JSON.stringify(body),
  });
}

function signedIn(token: string) {
  return { authorization: `Bearer ${token}` };
}

async function sessionEmail(token: string) {
  const response = await server.fetch(`${testOrigin}/api/auth/get-session`, {
    headers: signedIn(token),
  });
  const body = (await response.json()) as { user: { email: string } } | null;
  return body?.user.email ?? null;
}

async function signUp() {
  const response = await post("/sign-up/email", { ...ana, name: "" });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

test("signing in with the right password opens a session", async () => {
  await signUp();
  const response = await post("/sign-in/email", ana);
  expect(response.status).toBe(200);
  expect(await sessionEmail(response.headers.get("set-auth-token") ?? "")).toBe(ana.email);
});

test("a wrong password gets the same answer as an email with no account", async () => {
  await signUp();
  const wrongPassword = await post("/sign-in/email", { ...ana, password: "not the password" });
  const unknownEmail = await post("/sign-in/email", { ...ana, email: "nobody@example.com" });
  expect(wrongPassword.status).toBe(401);
  expect(unknownEmail.status).toBe(wrongPassword.status);
  expect(await unknownEmail.json()).toEqual(await wrongPassword.json());
  expect(wrongPassword.headers.get("set-auth-token")).toBeNull();
});

function resetFromPage(token: string, newPassword: string) {
  return server.fetch(`${testOrigin}/api/auth/reset-password`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify({ newPassword, token }),
  });
}

test("the link in the reset email sets a new password once and retires the old one", async () => {
  await signUp();
  const requested = await post("/request-password-reset", {
    email: ana.email,
    redirectTo: "/reset-password",
  });
  expect(requested.status).toBe(200);
  const opened = await server.fetch(server.lastEmail(ana.email, "reset_password")?.link ?? "", {
    redirect: "manual",
  });
  const landing = new URL(opened.headers.get("location") ?? "", testOrigin);
  expect(landing.pathname).toBe("/reset-password");
  const token = landing.searchParams.get("token") ?? "missing";

  const newPassword = "a brand new password";
  expect((await resetFromPage(token, newPassword)).status).toBe(200);
  expect((await post("/sign-in/email", ana)).status).toBe(401);
  expect((await post("/sign-in/email", { ...ana, password: newPassword })).status).toBe(200);

  const reused = await resetFromPage(token, "yet another one");
  expect(reused.status).toBe(400);
  expect(await reused.json()).toMatchObject({ code: "INVALID_TOKEN" });
});

async function withTwoStep() {
  const token = await signUp();
  const enabled = await post("/two-factor/enable", { password: ana.password }, signedIn(token));
  expect(enabled.status).toBe(200);
  const setup = (await enabled.json()) as { totpURI: string; backupCodes: string[] };
  expect(setup.totpURI).toMatch(/^otpauth:\/\/totp\/Example:/);
  const confirmed = await post(
    "/two-factor/verify-totp",
    { code: await authenticatorCode(setup.totpURI) },
    signedIn(token),
  );
  expect(confirmed.status).toBe(200);
  return setup;
}

test("with two-step on, a password alone doesn't open a session and a backup code finishes sign-in", async () => {
  const { backupCodes } = await withTwoStep();
  const signIn = await post("/sign-in/email", ana);
  expect(signIn.status).toBe(200);
  expect(await signIn.json()).toMatchObject({ twoFactorRedirect: true });
  expect(await sessionEmail(signIn.headers.get("set-auth-token") ?? "")).toBeNull();
  const pending = signIn.headers.get(twoFactorCookieHeader) ?? "";

  const verified = await post(
    "/two-factor/verify-backup-code",
    { code: backupCodes[0] },
    { [twoFactorCookieHeader]: pending, origin: testOrigin },
  );
  expect(verified.status).toBe(200);
  expect(await sessionEmail(verified.headers.get("set-auth-token") ?? "")).toBe(ana.email);

  const again = await post("/sign-in/email", ana);
  const reused = await post(
    "/two-factor/verify-backup-code",
    { code: backupCodes[0] },
    { [twoFactorCookieHeader]: again.headers.get(twoFactorCookieHeader) ?? "", origin: testOrigin },
  );
  expect(reused.status).toBe(401);
});

test("only a token-session request gets the pending two-step cookie in a header scripts can read", async () => {
  await withTwoStep();
  const browser = await server.fetch(`${testOrigin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify(ana),
  });
  expect(await browser.json()).toMatchObject({ twoFactorRedirect: true });
  expect(browser.headers.get(twoFactorCookieHeader)).toBeNull();

  const phone = await post("/sign-in/email", ana);
  expect(await phone.json()).toMatchObject({ twoFactorRedirect: true });
  expect(phone.headers.get(twoFactorCookieHeader)).toMatch(/better-auth\.two_factor=/);
});

test("slows down repeated sign-in attempts", async () => {
  server.blocked.authAttempts = true;
  const response = await post("/sign-in/email", ana);
  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({ error: "too_many_requests" });
});
