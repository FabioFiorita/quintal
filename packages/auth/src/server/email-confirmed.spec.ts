import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { tokenSessionHeader } from "../contracts/schemas.ts";
import { emailConfirmedPage } from "./email-confirmed.ts";
import { createAuthTestServer, exampleEmailConfirmedWording, testOrigin } from "./testing.ts";

const ana = { email: "ana@example.com", password: "correct horse battery", name: "" };

const browsers = {
  android:
    "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  iPhone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  iPad: "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  linux:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  linuxDesktopApp:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Tastik/6.0.0 Chrome/140.0.0.0 Electron/38.0.0 Safari/537.36",
  macDesktopApp:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Tastik/6.0.0 Chrome/140.0.0.0 Electron/38.0.0 Safari/537.36",
};

describe("the email confirmed page", () => {
  const page = emailConfirmedPage({
    translate: (locale, key) => exampleEmailConfirmedWording[locale][key],
    brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
    appLink: "example://",
  });

  async function open(query: string, headers: Record<string, string> = {}) {
    const response = page(
      new Request(`${testOrigin}/api/auth/email-confirmed${query}`, { headers }),
    );
    return { response, html: await response.text() };
  }

  test.each([
    {
      query: "?lang=en",
      lang: "en",
      title: "Email confirmed",
      lead: "You can go back to Example now.",
    },
    {
      query: "?lang=pt-BR",
      lang: "pt-BR",
      title: "E-mail confirmado",
      lead: "Você já pode voltar para o Example.",
    },
    {
      query: "?lang=en&error=TOKEN_EXPIRED",
      lang: "en",
      title: "This link has expired",
      lead: "Go back to Example and request a new one.",
    },
    {
      query: "?lang=pt-BR&error=INVALID_TOKEN",
      lang: "pt-BR",
      title: "Este link expirou",
      lead: "Volte para o Example e peça um novo.",
    },
  ])("says $title in $lang for $query", async ({ query, lang, title, lead }) => {
    const { response, html } = await open(query);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(html).toContain(`<html lang="${lang}"`);
    expect(html).toContain(`<title>${title} · Example</title>`);
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain(`<p>${lead}</p>`);
    expect(html).toContain("--accent: #0f766e;");
  });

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

  test.each(["windows", "linux", "linuxDesktopApp", "macDesktopApp"] as const)(
    "on a %s computer it offers no app to open",
    async (browser) => {
      for (const query of ["?lang=en", "?lang=pt-BR&error=INVALID_TOKEN"]) {
        const { html } = await open(query, { "user-agent": browsers[browser] });
        expect(html).not.toContain("example://");
        expect(html).not.toContain("<a ");
      }
    },
  );

  test("with a Mac's browser, which an iPad's Safari also sends, the button shows only on a touch screen", async () => {
    const { html } = await open("?lang=en", { "user-agent": browsers.mac });
    expect(html).toContain('<a class="button on-touch" href="example://">Open Example</a>');
    expect(html).toMatch(/a\.button\.on-touch \{ display: none; \}/);
    expect(html).toMatch(
      /@media \(pointer: coarse\) \{ a\.button\.on-touch \{ display: block; \} \}/,
    );
  });

  test("opens only the app the product set, whatever the link carries", async () => {
    const { html } = await open(
      "?lang=en&app=https://evil.example&callbackURL=https://evil.example&redirect=evil://",
      { "user-agent": browsers.android },
    );
    expect(html).toContain('href="example://"');
    expect(html).not.toContain("evil");
  });

  test("without a language in the link it follows the browser's language", async () => {
    const { html } = await open("", { "accept-language": "pt-BR,pt;q=0.9" });
    expect(html).toContain('<html lang="pt-BR"');
    expect(html).toContain("<h1>E-mail confirmado</h1>");
  });

  test("never writes what the link carries into the page", async () => {
    const { html } = await open('?lang="><script>alert(1)</script>&error=<b>x</b>');
    expect(html).toContain('<html lang="en"');
    expect(html).toContain("<h1>This link has expired</h1>");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>x</b>");
  });

  test("escapes the product's name and wording", async () => {
    const escaping = emailConfirmedPage({
      translate: () => `Tom & "Jerry" <b>`,
      brand: { name: "<Fish & Chips>", accent: '#000"><x', onAccent: "#fff" },
      appLink: 'fish://"><b>',
    });
    const html = await escaping(
      new Request(`${testOrigin}/api/auth/email-confirmed`, {
        headers: { "user-agent": browsers.android },
      }),
    ).text();
    expect(html).toContain('href="fish://&quot;&gt;&lt;b&gt;"');
    expect(html).toContain("<h1>Tom &amp; &quot;Jerry&quot; &lt;b&gt;</h1>");
    expect(html).toContain('<p class="brand">&lt;Fish &amp; Chips&gt;</p>');
    expect(html).toContain("--accent: #000&quot;&gt;&lt;x;");
    expect(html).not.toContain("<Fish");
    expect(html).not.toContain("<b>");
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
