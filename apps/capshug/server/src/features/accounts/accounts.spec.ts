import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { authenticatorCode } from "@quintal/auth/testing";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const server = await createTestApp();
afterAll(() => server.dispose());
beforeEach(() => server.reset());

const ana = { email: "ana@example.com", password: "correct horse battery" };
const phoneBrowser =
  "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
const computerBrowser =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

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

async function signUp(headers: Record<string, string> = {}) {
  const response = await post("/sign-up/email", { ...ana, name: "" }, headers);
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

test("signing up opens a session for the new account", async () => {
  const token = await signUp();
  expect(token).not.toBe("");
  expect(await sessionEmail(token)).toBe(ana.email);
  expect(await server.rowsIn("user")).toBe(1);
});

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

test.each([
  {
    language: "en-US",
    locale: "en",
    title: "Email confirmed",
    lead: "You can go back to Capshug now.",
    open: "Open Capshug",
  },
  {
    language: "pt-BR,pt;q=0.9",
    locale: "pt-BR",
    title: "E-mail confirmado",
    lead: "Você já pode voltar para o Capshug.",
    open: "Abrir o Capshug",
  },
])(
  "the verification email follows the $language device language, confirms the address and says so",
  async ({ language, locale, title, lead, open }) => {
    const token = await signUp({ "accept-language": language });
    const email = server.lastEmail(ana.email, "verify_email");
    expect(email).toMatchObject({
      locale,
      link: expect.stringMatching(/^http:\/\/capshug\.test\//),
    });
    const opened = await server.fetch(email?.link ?? "", { redirect: "manual" });
    expect(opened.status).toBe(302);
    const landed = await server.fetch(new URL(opened.headers.get("location") ?? "", testOrigin), {
      headers: { "user-agent": phoneBrowser },
    });
    expect(landed.status).toBe(200);
    expect(landed.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const page = await landed.text();
    expect(page).toContain(`<html lang="${locale}"`);
    expect(page).toContain(`<h1>${title}</h1>`);
    expect(page).toContain(`<p>${lead}</p>`);
    expect(page).toContain(`<a class="button" href="capshug://">${open}</a>`);
    expect(page).toContain("--accent: #6d3be6;");
    expect(page).toContain("--mark: #bba4ff;");
    const session = await server.fetch(`${testOrigin}/api/auth/get-session`, {
      headers: signedIn(token),
    });
    expect(await session.json()).toMatchObject({ user: { emailVerified: true } });
  },
);

test.each([
  {
    language: "en",
    title: "This link has expired",
    lead: "Go back to Capshug and request a new one.",
    open: "Open Capshug",
  },
  {
    language: "pt-BR",
    title: "Este link expirou",
    lead: "Volte para o Capshug e peça um novo.",
    open: "Abrir o Capshug",
  },
])(
  "a broken confirmation link says in $language to ask the app for a new one",
  async ({ language, title, lead, open }) => {
    await signUp({ "accept-language": language });
    const link = new URL(server.lastEmail(ana.email, "verify_email")?.link ?? "");
    link.searchParams.set("token", "not-a-token");
    const opened = await server.fetch(link, { redirect: "manual" });
    const landed = await server.fetch(new URL(opened.headers.get("location") ?? "", testOrigin), {
      headers: { "user-agent": phoneBrowser },
    });
    expect(landed.status).toBe(200);
    const page = await landed.text();
    expect(page).toContain(`<h1>${title}</h1>`);
    expect(page).toContain(`<p>${lead}</p>`);
    expect(page).toContain(`<a class="button" href="capshug://">${open}</a>`);
  },
);

test("on a computer the confirmed page offers no app to open", async () => {
  await signUp({ "accept-language": "pt-BR" });
  const email = server.lastEmail(ana.email, "verify_email");
  const opened = await server.fetch(email?.link ?? "", { redirect: "manual" });
  const landed = await server.fetch(new URL(opened.headers.get("location") ?? "", testOrigin), {
    headers: { "user-agent": computerBrowser },
  });
  const page = await landed.text();
  expect(page).toContain("<h1>E-mail confirmado</h1>");
  expect(page).not.toContain("capshug://");
  expect(page).not.toContain("Abrir o Capshug");
});

async function requestReset(language: string) {
  await signUp();
  const requested = await post(
    "/request-password-reset",
    { email: ana.email, redirectTo: "/reset-password" },
    { "accept-language": language },
  );
  expect(requested.status).toBe(200);
  return server.lastEmail(ana.email, "reset_password");
}

async function openResetLink(link: string, language: string, userAgent = computerBrowser) {
  const opened = await server.fetch(link, { redirect: "manual" });
  expect(opened.status).toBe(302);
  const landing = new URL(opened.headers.get("location") ?? "", testOrigin);
  expect(landing.pathname).toBe("/reset-password");
  const page = await server.fetch(landing, {
    headers: { "accept-language": language, "user-agent": userAgent },
  });
  expect(page.status).toBe(200);
  expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
  return { landing, html: await page.text() };
}

function resetFromPage(token: string, newPassword: string) {
  return server.fetch(`${testOrigin}/api/auth/reset-password`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify({ newPassword, token }),
  });
}

test.each([
  { language: "en", locale: "en", title: "Set a new password", label: "New password" },
  { language: "pt-BR", locale: "pt-BR", title: "Criar uma senha nova", label: "Senha nova" },
])(
  "the $language reset email opens Capshug's page, which sets a new password and retires the old one",
  async ({ language, locale, title, label }) => {
    const email = await requestReset(language);
    expect(email?.locale).toBe(locale);
    const { landing, html } = await openResetLink(email?.link ?? "", language);
    expect(html).toContain(`<html lang="${locale}"`);
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain(`<label for="password">${label}</label>`);
    expect(html).toContain("--accent: #6d3be6;");
    expect(html).toContain("--mark: #bba4ff;");
    expect(html).not.toContain(landing.searchParams.get("token") ?? "missing");

    const newPassword = "a brand new password";
    const reset = await resetFromPage(landing.searchParams.get("token") ?? "", newPassword);
    expect(reset.status).toBe(200);
    expect((await post("/sign-in/email", ana)).status).toBe(401);
    expect((await post("/sign-in/email", { ...ana, password: newPassword })).status).toBe(200);

    const reused = await resetFromPage(landing.searchParams.get("token") ?? "", "yet another one");
    expect(reused.status).toBe(400);
    expect(await reused.json()).toMatchObject({ code: "INVALID_TOKEN" });
  },
);

test.each([
  { language: "en", open: "Open Capshug" },
  { language: "pt-BR", open: "Abrir o Capshug" },
])(
  "on a phone, the $language reset page's saved password offers to open Capshug",
  async ({ language, open }) => {
    const email = await requestReset(language);
    const { html } = await openResetLink(email?.link ?? "", language, phoneBrowser);
    const saved = /data-state="done"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
    expect(saved).toContain(`<a class="button" href="capshug://">${open}</a>`);
  },
);

test("on a computer the reset page offers no app to open", async () => {
  const email = await requestReset("pt-BR");
  const { html } = await openResetLink(email?.link ?? "", "pt-BR", computerBrowser);
  expect(html).toContain("<h1>Criar uma senha nova</h1>");
  expect(html).not.toContain("capshug://");
  expect(html).not.toContain("Abrir o Capshug");
});

test.each([
  { language: "en", title: "This link has expired" },
  { language: "pt-BR", title: "Este link expirou" },
])(
  "a broken reset link says in $language to ask Capshug for a new one",
  async ({ language, title }) => {
    const email = await requestReset(language);
    const { landing, html } = await openResetLink(
      `${email?.link.replace(/\/reset-password\/[^?]+/, "/reset-password/not-a-token")}`,
      language,
    );
    expect(landing.searchParams.get("error")).toBe("INVALID_TOKEN");
    expect(html).toContain(`<title>${title} · Capshug</title>`);
    expect(html).not.toContain("<form");
    expect((await post("/sign-in/email", ana)).status).toBe(200);
  },
);

test("asking to reset an address with no account sends nothing and says the same", async () => {
  const response = await post("/request-password-reset", {
    email: "nobody@example.com",
    redirectTo: "/reset-password",
  });
  expect(response.status).toBe(200);
  expect(server.lastEmail("nobody@example.com", "reset_password")).toBeUndefined();
});

async function withTwoStep() {
  const token = await signUp();
  const enabled = await post("/two-factor/enable", { password: ana.password }, signedIn(token));
  expect(enabled.status).toBe(200);
  const setup = (await enabled.json()) as { totpURI: string; backupCodes: string[] };
  expect(setup.totpURI).toMatch(/^otpauth:\/\/totp\/Capshug:/);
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
