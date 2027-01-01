import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { tokenSessionHeader } from "../contracts/schemas.ts";
import { emailConfirmedPage } from "./email-confirmed.ts";
import { exampleUserAgents } from "../testing/user-agents.ts";
import { createAuthTestServer, exampleWording, testOrigin } from "./testing.ts";

const ana = { email: "ana@example.com", password: "correct horse battery", name: "" };

const browsers = exampleUserAgents;

describe("the email confirmed page", () => {
  const page = emailConfirmedPage({
    wording: exampleWording,
    brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
    schemes: { production: "example", preview: "example-preview" },
  });

  async function open(query: string, headers: Record<string, string> = {}) {
    const response = page(
      new Request(`${testOrigin}/api/auth/email-confirmed${query}`, { headers }),
    );
    return { response, html: await response.text() };
  }

  test.each([
    { browser: "android", query: "?lang=en", label: "Open Example" },
    { browser: "iPhone", query: "?lang=pt-BR", label: "Abrir o Example" },
    { browser: "iPad", query: "?lang=en&error=TOKEN_EXPIRED", label: "Open Example" },
    { browser: "android", query: "?lang=pt-BR&error=INVALID_TOKEN", label: "Abrir o Example" },
  ] as const)(
    "on $browser it offers to open the app for $query",
    async ({ browser, query, label }) => {
      const { html } = await open(query, { "user-agent": browsers[browser] });
      expect(html).toContain(`<a class="button" href="example://">${label}</a>`);
    },
  );

  test("opens only the app the product set, whatever the link carries", async () => {
    const { html } = await open(
      "?lang=en&app=https://evil.example&callbackURL=https://evil.example&redirect=evil://",
      { "user-agent": browsers.android },
    );
    expect(html).toContain('href="example://"');
    expect(html).not.toContain("evil");
  });
});

describe("following the confirmation link", () => {
  let server: Awaited<ReturnType<typeof createAuthTestServer>>;

  beforeAll(async () => {
    server = await createAuthTestServer();
  });
  afterAll(() => server?.dispose());
  beforeEach(() => server.reset());

  function signUp(headers: Record<string, string>, callbackURL: string) {
    return server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ ...ana, callbackURL }),
    });
  }

  async function follow(link: string) {
    const verified = await server.fetch(link, { redirect: "manual" });
    expect(verified.status).toBe(302);
    return verified.headers.get("location") ?? "";
  }

  const cookiesOf = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");

  async function emailVerified() {
    const signIn = await server.fetch(`${testOrigin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
      body: JSON.stringify({ email: ana.email, password: ana.password }),
    });
    const body = (await signIn.json()) as { user: { emailVerified: boolean } };
    return body.user.emailVerified;
  }

  test.each([
    { language: "en-US", lang: "en", title: "Email confirmed" },
    { language: "pt-BR,pt;q=0.9", lang: "pt-BR", title: "E-mail confirmado" },
  ])(
    "an app sign-up in $language confirms the address and lands on the confirmed page",
    async ({ language, lang, title }) => {
      const signedUp = await signUp(
        { [tokenSessionHeader]: "true", "accept-language": language },
        "/",
      );
      expect(signedUp.status).toBe(200);
      const location = await follow(server.lastEmail(ana.email, "verify_email")?.link ?? "");
      expect(location).toBe(`/api/auth/email-confirmed?lang=${lang}`);
      const landed = await server.fetch(new URL(location, testOrigin));
      expect(landed.status).toBe(200);
      expect(landed.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(await landed.text()).toContain(`<h1>${title}</h1>`);
      expect(await emailVerified()).toBe(true);
    },
  );

  test("a browser sign-up goes back to where the web app asked", async () => {
    const signedUp = await signUp({ origin: testOrigin }, "/app/");
    expect(signedUp.status).toBe(200);
    expect(await follow(server.lastEmail(ana.email, "verify_email")?.link ?? "")).toBe("/app/");
    expect(await emailVerified()).toBe(true);
  });

  test("a browser that opens the link is signed in, even one that didn't sign up", async () => {
    await signUp({ origin: testOrigin }, "/app/");
    const verified = await server.fetch(server.lastEmail(ana.email, "verify_email")?.link ?? "", {
      redirect: "manual",
    });
    const session = await server.fetch(`${testOrigin}/api/auth/get-session`, {
      headers: { cookie: cookiesOf(verified) },
    });
    expect(await session.json()).toMatchObject({
      user: { email: ana.email, emailVerified: true },
    });
  });

  test("a product with no web app to open confirms the address and signs no browser in", async () => {
    const phoneOnly = await createAuthTestServer({ hasWebApp: false });
    await phoneOnly.fetch(`${testOrigin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
      body: JSON.stringify({ ...ana, callbackURL: "/" }),
    });
    const verified = await phoneOnly.fetch(
      phoneOnly.lastEmail(ana.email, "verify_email")?.link ?? "",
      { redirect: "manual" },
    );
    const sessions = await phoneOnly.rowsIn("session");
    await phoneOnly.dispose();
    expect(verified.status).toBe(302);
    expect(cookiesOf(verified)).toBe("");
    expect(sessions).toBe(1);
  });

  test("a broken link from an app sign-up lands on the expired page and confirms nothing", async () => {
    await signUp({ [tokenSessionHeader]: "true", "accept-language": "pt-BR" }, "/");
    const link = new URL(server.lastEmail(ana.email, "verify_email")?.link ?? "");
    link.searchParams.set("token", `${link.searchParams.get("token")}x`);
    const location = await follow(link.href);
    expect(location).toBe("/api/auth/email-confirmed?lang=pt-BR&error=INVALID_TOKEN");
    const landed = await server.fetch(new URL(location, testOrigin));
    expect(landed.status).toBe(200);
    expect(await landed.text()).toContain("<h1>Este link expirou</h1>");
    expect(await emailVerified()).toBe(false);
  });
});
