import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { socialProviders } from "@quintal/auth/contracts";
import { testIdentityProviders } from "@quintal/auth/testing";
import { desktopSignInReturn } from "@tastik/contracts";
import { createTestApp, testOrigin } from "@tastik/server/testing";
import { desktopSignIn, isSignInLink, signInLifetimeMs, signInProviders } from "../src/sign-in.mjs";

const googleClientId = "tastik-test.apps.googleusercontent.com";
const providers = await testIdentityProviders({
  audiences: { apple: "test.tastik.app", google: googleClientId },
});
const ana = { subject: "108765432109876543210", email: "ana@example.com" };

let server: Awaited<ReturnType<typeof createTestApp>>;

beforeAll(async () => {
  vi.stubGlobal("fetch", providers.fetch(globalThis.fetch));
  server = await createTestApp({
    socialSignIn: { google: { clientId: googleClientId, clientSecret: "google-test-secret" } },
  });
});

afterAll(async () => {
  await server?.dispose();
  vi.unstubAllGlobals();
});

beforeEach(async () => server.reset());
afterEach(() => {
  clock.now = 0;
});

const clock = { now: 0 };

function theApp() {
  const opened: string[] = [];
  const kept: string[] = [];
  const trades: string[] = [];
  const signIn = desktopSignIn({
    server: testOrigin,
    openInBrowser: (url) => opened.push(url),
    send: async (input, init) => {
      trades.push(input instanceof Request ? input.url : input.toString());
      return server.fetch(input instanceof Request ? input : String(input), init);
    },
    keep: async (token) => {
      kept.push(token);
    },
    now: () => clock.now,
  });
  return { signIn, opened, kept, trades };
}

async function browserReturns(started: string, language = "en") {
  const cookies: string[] = [];
  const headers = () => ({ "accept-language": language, cookie: cookies.join("; ") });
  const remember = (response: Response) => {
    for (const line of response.headers.getSetCookie()) cookies.push(line.split(";")[0] ?? "");
    return response;
  };
  const toGoogle = remember(await server.fetch(started, { headers: headers() }));
  const state = new URL(toGoogle.headers.get("location") ?? "").searchParams.get("state") ?? "";
  const code = providers.authorizationCode(ana, "google");
  let answer = remember(
    await server.fetch(
      `${testOrigin}/api/auth/callback/google?${new URLSearchParams({ code, state })}`,
      { headers: headers() },
    ),
  );
  while (answer.status === 302) {
    const next = new URL(answer.headers.get("location") ?? "", testOrigin);
    answer = remember(await server.fetch(next.href, { headers: headers() }));
  }
  const page = await answer.text();
  const href = /<a class="button" href="([^"]+)"/.exec(page)?.[1] ?? "";
  return { page, link: href.replaceAll("&amp;", "&") };
}

async function signedInAs(token: string) {
  const response = await server.fetch(`${testOrigin}/api/auth/get-session`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const body: { user: { email: string } } | null = await response.json();
  return body?.user.email ?? null;
}

test("opens the sign-in in the person's browser and keeps the session the server hands back", async () => {
  const { signIn, opened, kept } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  expect(opened[0]?.startsWith(`${testOrigin}/api/auth/desktop-sign-in/start?`)).toBe(true);
  expect(new URL(opened[0] ?? "").searchParams.has("code_verifier")).toBe(false);
  const { page, link } = await browserReturns(opened[0] ?? "");
  expect(page).toContain("Open Tastik");
  expect(link.startsWith(`${desktopSignInReturn}?`)).toBe(true);
  await signIn.finish(link);
  expect(await outcome).toBe("signed_in");
  expect(kept).toHaveLength(1);
  expect(await signedInAs(kept[0] ?? "")).toBe(ana.email);
});

test("the browser page speaks Brazilian Portuguese to a Brazilian browser", async () => {
  const { signIn, opened } = theApp();
  void signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const { page } = await browserReturns(opened[0] ?? "", "pt-BR");
  expect(page).toContain("Você entrou");
  expect(page).toContain("Abrir o Tastik");
});

test("a sign-in link the app didn't start is ignored and signs nobody in", async () => {
  const other = theApp();
  void other.signIn.start("google");
  await vi.waitUntil(() => other.opened.length === 1);
  const { link } = await browserReturns(other.opened[0] ?? "");

  const { signIn, kept, trades } = theApp();
  await signIn.finish(link);
  expect(kept).toEqual([]);
  expect(trades).toEqual([]);
});

test("a link for another sign-in is ignored while the app's own keeps waiting", async () => {
  const other = theApp();
  void other.signIn.start("google");
  await vi.waitUntil(() => other.opened.length === 1);
  const stray = await browserReturns(other.opened[0] ?? "");

  const { signIn, opened, kept, trades } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  await signIn.finish(stray.link);
  expect(trades).toEqual([]);
  const { link } = await browserReturns(opened[0] ?? "");
  await signIn.finish(link);
  expect(await outcome).toBe("signed_in");
  expect(kept).toHaveLength(1);
});

test("the same link handed over twice signs in once", async () => {
  const { signIn, opened, kept, trades } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const { link } = await browserReturns(opened[0] ?? "");
  await signIn.finish(link);
  await signIn.finish(link);
  expect(await outcome).toBe("signed_in");
  expect(kept).toHaveLength(1);
  expect(trades).toHaveLength(1);
});

test("the same link delivered twice at once is traded once", async () => {
  const { signIn, opened, kept, trades } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const { link } = await browserReturns(opened[0] ?? "");
  await Promise.all([signIn.finish(link), signIn.finish(link)]);
  expect(await outcome).toBe("signed_in");
  expect(kept).toHaveLength(1);
  expect(trades).toHaveLength(1);
});

test("a failure in the browser ends the wait with no session", async () => {
  const { signIn, opened, kept } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const state = new URL(opened[0] ?? "").searchParams.get("state") ?? "";
  await signIn.finish(`${desktopSignInReturn}?${new URLSearchParams({ state, error: "failed" })}`);
  expect(await outcome).toBe("failed");
  expect(kept).toEqual([]);
});

test("a code the server no longer accepts ends the wait with no session", async () => {
  const { signIn, opened, kept } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const { link } = await browserReturns(opened[0] ?? "");
  const used = new URL(link);
  used.searchParams.set("code", "x".repeat(43));
  await signIn.finish(used.href);
  expect(await outcome).toBe("failed");
  expect(kept).toEqual([]);
});

test("Cancel ends the wait, the late link is ignored, and trying again works", async () => {
  const { signIn, opened, kept } = theApp();
  const first = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  signIn.cancel();
  expect(await first).toBe("cancelled");
  const late = await browserReturns(opened[0] ?? "");
  await signIn.finish(late.link);
  expect(kept).toEqual([]);

  const again = signIn.start("google");
  await vi.waitUntil(() => opened.length === 2);
  const { link } = await browserReturns(opened[1] ?? "");
  await signIn.finish(link);
  expect(await again).toBe("signed_in");
});

test("starting again replaces the sign-in left open in the browser", async () => {
  const { signIn, opened, kept } = theApp();
  const abandoned = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const current = signIn.start("google");
  expect(await abandoned).toBe("cancelled");
  await vi.waitUntil(() => opened.length === 2);
  const stale = await browserReturns(opened[0] ?? "");
  await signIn.finish(stale.link);
  expect(kept).toEqual([]);
  const { link } = await browserReturns(opened[1] ?? "");
  await signIn.finish(link);
  expect(await current).toBe("signed_in");
});

test("a link that comes back after ten minutes ends the wait without signing in", async () => {
  const { signIn, opened, kept, trades } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const { link } = await browserReturns(opened[0] ?? "");
  clock.now = signInLifetimeMs + 1;
  await signIn.finish(link);
  expect(await outcome).toBe("failed");
  expect(kept).toEqual([]);
  expect(trades).toEqual([]);
});

test("a link just inside ten minutes still signs in", async () => {
  const { signIn, opened } = theApp();
  const outcome = signIn.start("google");
  await vi.waitUntil(() => opened.length === 1);
  const { link } = await browserReturns(opened[0] ?? "");
  clock.now = signInLifetimeMs;
  await signIn.finish(link);
  expect(await outcome).toBe("signed_in");
});

test("speaks the server's return address and providers", () => {
  expect(isSignInLink(`${desktopSignInReturn}?code=a&state=b`)).toBe(true);
  expect(isSignInLink("tastik://lists/sign-in")).toBe(false);
  expect(isSignInLink("tastik://app/sign-in")).toBe(false);
  expect([...signInProviders].sort()).toEqual([...socialProviders].sort());
});
