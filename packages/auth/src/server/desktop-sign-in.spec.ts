import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { SocialIdentity } from "../client/adapters/local.ts";
import { appOriginHeader, tokenSessionHeader, type SocialProvider } from "../contracts/schemas.ts";
import { testIdentityProviders } from "../testing/identity-providers.ts";
import { escapeHtml } from "@quintal/email";
import { codeChallenge, desktopSignInPaths } from "./desktop-sign-in.ts";
import {
  createAuthTestServer,
  testDesktopReturn,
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

beforeEach(async () => server.reset());
afterEach(() => vi.useRealTimers());

const ana: SocialIdentity = { subject: "108765432109876543210", email: "ana@example.com" };
const bia: SocialIdentity = { subject: "108765432109876543299", email: "bia@example.com" };
const relay: SocialIdentity = {
  subject: "001234.apple-subject",
  email: "x7k2p9q4mz@privaterelay.appleid.com",
  privateEmail: true,
};

function randomValue() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCodePoint(...bytes))
    .replace(/=+$/, "")
    .replaceAll("+", "-")
    .replaceAll("/", "_");
}

async function macApp() {
  const verifier = randomValue();
  return { state: randomValue(), verifier, challenge: await codeChallenge(verifier) };
}

const browserClock = () => vi.getMockedSystemTime()?.getTime() ?? 0;

function cookieExpiry(attributes: readonly string[]) {
  for (const attribute of attributes) {
    const [key = "", value = ""] = attribute.trim().split("=");
    if (/^max-age$/i.test(key)) return browserClock() + Number(value) * 1000;
    if (/^expires$/i.test(key)) return Date.parse(value);
  }
  return Infinity;
}

class Browser {
  readonly cookies = new Map<string, { value: string; expires: number }>();
  language = "en";

  async fetch(url: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("accept-language", this.language);
    const cookie = this.cookieHeader();
    if (cookie) headers.set("cookie", cookie);
    const response = await server.fetch(url, { ...init, headers });
    for (const line of response.headers.getSetCookie()) {
      const [pair = "", ...attributes] = line.split(";");
      const name = pair.slice(0, pair.indexOf("="));
      const expires = cookieExpiry(attributes);
      if (expires <= browserClock()) this.cookies.delete(name);
      else this.cookies.set(name, { value: pair.slice(pair.indexOf("=") + 1), expires });
    }
    return response;
  }

  cookieHeader() {
    for (const [name, { expires }] of this.cookies)
      if (expires <= browserClock()) this.cookies.delete(name);
    return [...this.cookies].map(([name, { value }]) => `${name}=${value}`).join("; ");
  }

  async follow(response: Response) {
    let answer = response;
    let next = URL.parse(answer.headers.get("location") ?? "", testOrigin);
    while (answer.status === 302 && next?.origin === testOrigin) {
      answer = await this.fetch(next.href);
      next = URL.parse(answer.headers.get("location") ?? "", testOrigin);
    }
    return answer;
  }
}

const startAddress = (provider: SocialProvider, app: { state: string; challenge: string }) =>
  `${testOrigin}${desktopSignInPaths.start}?${new URLSearchParams({
    provider,
    state: app.state,
    code_challenge: app.challenge,
  })}`;

async function openProvider(
  browser: Browser,
  provider: SocialProvider,
  app: { state: string; challenge: string },
) {
  const started = await browser.fetch(startAddress(provider, app));
  expect(started.status).toBe(302);
  const page = new URL(started.headers.get("location") ?? "");
  return { page, state: page.searchParams.get("state") ?? "" };
}

async function returnFromProvider(
  browser: Browser,
  provider: SocialProvider,
  identity: SocialIdentity,
  state: string,
) {
  const code = providers.authorizationCode(identity, provider);
  const callback =
    provider === "apple"
      ? await browser.fetch(`${testOrigin}/api/auth/callback/apple`, {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            origin: "https://appleid.apple.com",
          },
          body: new URLSearchParams({ code, state }),
        })
      : await browser.fetch(
          `${testOrigin}/api/auth/callback/google?${new URLSearchParams({ code, state })}`,
        );
  return browser.follow(callback);
}

function appLink(page: string) {
  const href = /<a class="button" href="([^"]+)"/.exec(page)?.[1];
  return href === undefined ? null : new URL(href.replaceAll("&amp;", "&"));
}

async function signInInBrowser(
  browser: Browser,
  provider: SocialProvider,
  identity: SocialIdentity,
  app: { state: string; challenge: string },
) {
  const { state } = await openProvider(browser, provider, app);
  const finished = await returnFromProvider(browser, provider, identity, state);
  expect(finished.status).toBe(200);
  const page = await finished.text();
  return { page, link: appLink(page) };
}

function exchange(code: string, verifier: string) {
  return server.fetch(`${testOrigin}${desktopSignInPaths.token}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, code_verifier: verifier }),
  });
}

async function accountWith(headers: Record<string, string>) {
  const response = await server.fetch(`${testOrigin}/api/auth/get-session`, { headers });
  const body: { user: { email: string } } | null = await response.json();
  return body?.user.email ?? null;
}

async function signInOnWeb(browser: Browser, identity: SocialIdentity) {
  const response = await browser.fetch(`${testOrigin}/api/auth/sign-in/social`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify({
      provider: "google",
      idToken: { token: await providers.idToken("google", identity) },
    }),
  });
  expect(response.status).toBe(200);
}

async function signInOnPhone(identity: SocialIdentity) {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-in/social`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: testPhoneOrigin,
      [tokenSessionHeader]: "true",
      [appOriginHeader]: testPhoneOrigin,
    },
    body: JSON.stringify({
      provider: "google",
      idToken: { token: await providers.idToken("google", identity) },
    }),
  });
  return { authorization: `Bearer ${response.headers.get("set-auth-token")}` };
}

const browserAccount = (browser: Browser) =>
  accountWith({
    cookie: browser.cookieHeader(),
  });

describe("ACC-1 and ACC-2 on the Mac: signing in through the person's own browser", () => {
  test("sends Apple and Google back to the same addresses web sign-in already uses", async () => {
    for (const provider of ["apple", "google"] as const) {
      const { page } = await openProvider(new Browser(), provider, await macApp());
      expect(page.searchParams.get("redirect_uri")).toBe(
        `${testOrigin}/api/auth/callback/${provider}`,
      );
    }
  });

  test("Google signs the app in, and the browser is left as it was", async () => {
    const app = await macApp();
    const browser = new Browser();
    const { page, link } = await signInInBrowser(browser, "google", ana, app);
    expect(page).toContain(escapeHtml("You're signed in"));
    expect(link?.href.startsWith(`${testDesktopReturn}?`)).toBe(true);
    expect(link?.searchParams.get("state")).toBe(app.state);
    expect(link?.searchParams.has("token")).toBe(false);
    expect(await server.rowsIn("session")).toBe(0);
    expect(await browserAccount(browser)).toBeNull();

    const answer = await exchange(link?.searchParams.get("code") ?? "", app.verifier);
    expect(answer.status).toBe(200);
    const { token } = (await answer.json()) as { token: string };
    expect(await accountWith({ authorization: `Bearer ${token}` })).toBe(ana.email);
    expect(await server.rowsIn("session")).toBe(1);
  });

  test("Apple's Hide My Email signs the app in the same way", async () => {
    const app = await macApp();
    const { link } = await signInInBrowser(new Browser(), "apple", relay, app);
    const answer = await exchange(link?.searchParams.get("code") ?? "", app.verifier);
    const { token } = (await answer.json()) as { token: string };
    expect(await accountWith({ authorization: `Bearer ${token}` })).toBe(relay.email);
  });

  test("someone already signed in to the web in that browser stays signed in, and so does every other device", async () => {
    const browser = new Browser();
    await signInOnWeb(browser, bia);
    const phone = await signInOnPhone(ana);
    const app = await macApp();
    const { link } = await signInInBrowser(browser, "google", ana, app);
    const answer = await exchange(link?.searchParams.get("code") ?? "", app.verifier);
    const { token } = (await answer.json()) as { token: string };

    expect(await browserAccount(browser)).toBe(bia.email);
    expect(await accountWith(phone)).toBe(ana.email);
    expect(await accountWith({ authorization: `Bearer ${token}` })).toBe(ana.email);
    expect(await server.rowsIn("session")).toBe(3);
  });

  test("the same person signed in on the web in that browser keeps that session too", async () => {
    const browser = new Browser();
    await signInOnWeb(browser, ana);
    const before = new Map(browser.cookies);
    const app = await macApp();
    await signInInBrowser(browser, "google", ana, app);
    expect(await browserAccount(browser)).toBe(ana.email);
    expect(browser.cookies.get("better-auth.session_token")?.value).toBe(
      before.get("better-auth.session_token")?.value,
    );
  });

  test("someone who signs in to the web in that browser while the app waits stays signed in", async () => {
    const browser = new Browser();
    const app = await macApp();
    const { state } = await openProvider(browser, "google", app);
    await signInOnWeb(browser, bia);
    const finished = await returnFromProvider(browser, "google", ana, state);
    const link = appLink(await finished.text());
    const answer = await exchange(link?.searchParams.get("code") ?? "", app.verifier);
    const { token } = (await answer.json()) as { token: string };
    expect(await browserAccount(browser)).toBe(bia.email);
    expect(await accountWith({ authorization: `Bearer ${token}` })).toBe(ana.email);
  });

  test("the page and its link speak the browser's language", async () => {
    const browser = new Browser();
    browser.language = "pt-BR";
    const { page, link } = await signInInBrowser(browser, "google", ana, await macApp());
    expect(page).toContain("Você entrou");
    expect(page).toContain("Abrir o Example");
    expect(page).toContain(`<meta http-equiv="refresh" content="0;url=${testDesktopReturn}?`);
    expect(link).not.toBeNull();
  });
});

describe("A code that reaches another app is worth nothing", () => {
  test("without the verifier the app kept, the code signs nobody in, and is spent", async () => {
    const app = await macApp();
    const { link } = await signInInBrowser(new Browser(), "google", ana, app);
    const code = link?.searchParams.get("code") ?? "";
    const stolen = await exchange(code, (await macApp()).verifier);
    expect(stolen.status).toBe(400);
    expect(await stolen.json()).toMatchObject({ code: "INVALID_CODE" });
    expect((await exchange(code, app.verifier)).status).toBe(400);
    expect(await server.rowsIn("session")).toBe(0);
  });

  test("a code works once", async () => {
    const app = await macApp();
    const { link } = await signInInBrowser(new Browser(), "google", ana, app);
    const code = link?.searchParams.get("code") ?? "";
    expect((await exchange(code, app.verifier)).status).toBe(200);
    expect((await exchange(code, app.verifier)).status).toBe(400);
    expect(await server.rowsIn("session")).toBe(1);
  });

  test("a code still works after someone leaves the browser's Open Tastik prompt for a few minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const app = await macApp();
    const { link } = await signInInBrowser(new Browser(), "google", ana, app);
    vi.advanceTimersByTime(4.5 * 60_000);
    const answer = await exchange(link?.searchParams.get("code") ?? "", app.verifier);
    expect(answer.status).toBe(200);
  });

  test("a code stops working five minutes after the browser got it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const app = await macApp();
    const { link } = await signInInBrowser(new Browser(), "google", ana, app);
    vi.advanceTimersByTime(5 * 60_000 + 1_000);
    const answer = await exchange(link?.searchParams.get("code") ?? "", app.verifier);
    expect(answer.status).toBe(400);
    expect(await server.rowsIn("session")).toBe(0);
  });

  test("a code nobody issued signs nobody in", async () => {
    const app = await macApp();
    expect((await exchange(randomValue(), app.verifier)).status).toBe(400);
  });
});

describe("When the sign-in doesn't finish in the browser", () => {
  test("cancelling at Google sends the app back a failure, with no code and no session", async () => {
    const app = await macApp();
    const browser = new Browser();
    const { state } = await openProvider(browser, "google", app);
    const cancelled = await browser.follow(
      await browser.fetch(
        `${testOrigin}/api/auth/callback/google?${new URLSearchParams({ error: "access_denied", state })}`,
      ),
    );
    expect(cancelled.status).toBe(200);
    const page = await cancelled.text();
    expect(page).toContain(escapeHtml("Sign-in didn't finish"));
    const link = appLink(page);
    expect(link?.searchParams.get("state")).toBe(app.state);
    expect(link?.searchParams.get("error")).toBe("failed");
    expect(link?.searchParams.has("code")).toBe(false);
    expect(await server.rowsIn("session")).toBe(0);
  });

  test("cancelling after someone signed in to the web in that browser leaves them signed in", async () => {
    const browser = new Browser();
    const { state } = await openProvider(browser, "google", await macApp());
    await signInOnWeb(browser, bia);
    await browser.follow(
      await browser.fetch(
        `${testOrigin}/api/auth/callback/google?${new URLSearchParams({ error: "access_denied", state })}`,
      ),
    );
    expect(await browserAccount(browser)).toBe(bia.email);
    expect(await server.rowsIn("session")).toBe(1);
  });

  test("a finish address nobody started shows an expired page with nothing to open", async () => {
    const browser = new Browser();
    const answer = await browser.fetch(
      `${testOrigin}${desktopSignInPaths.finish}?flow=${randomValue()}`,
    );
    const page = await answer.text();
    expect(page).toContain("This sign-in has expired");
    expect(appLink(page)).toBeNull();
  });

  test("a sign-in finished just before the provider gives up still reaches the app, and leaves no session in the browser", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const app = await macApp();
    const browser = new Browser();
    const { state } = await openProvider(browser, "google", app);
    vi.advanceTimersByTime(4.5 * 60_000);
    const finished = await returnFromProvider(browser, "google", ana, state);
    expect(appLink(await finished.text())?.searchParams.has("code")).toBe(true);
    expect(await server.rowsIn("session")).toBe(0);
    expect(await browserAccount(browser)).toBeNull();
  });

  test("starting again after giving up works", async () => {
    const browser = new Browser();
    const abandoned = await macApp();
    await openProvider(browser, "google", abandoned);
    const app = await macApp();
    const { link } = await signInInBrowser(browser, "google", ana, app);
    expect((await exchange(link?.searchParams.get("code") ?? "", app.verifier)).status).toBe(200);
  });
});

test("refuses a start without a proper state and challenge", async () => {
  const browser = new Browser();
  const answer = await browser.fetch(
    `${testOrigin}${desktopSignInPaths.start}?provider=google&state=short&code_challenge=short`,
  );
  expect(answer.status).toBe(400);
});

test("slows down repeated desktop sign-ins and code trades", async () => {
  server.blocked.authAttempts = true;
  const app = await macApp();
  expect((await new Browser().fetch(startAddress("google", app))).status).toBe(429);
  expect((await exchange(randomValue(), app.verifier)).status).toBe(429);
});
