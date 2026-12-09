import { appOriginHeader, tokenSessionHeader } from "@quintal/auth/contracts";
import { phoneOrigins } from "@tastik/contracts";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { desktopOrigin } from "../../app.ts";

const ana = { email: "ana@example.com", password: "correct horse battery", name: "" };
const [phoneOrigin = ""] = phoneOrigins;
let server: Awaited<ReturnType<typeof createTestApp>>;

beforeAll(async () => {
  server = await createTestApp();
});
afterAll(async () => server?.dispose());
beforeEach(async () => server.reset());

async function signUp(headers: Record<string, string>) {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ ...ana, callbackURL: "/app/" }),
  });
  expect(response.status).toBe(200);
}

async function openEmailedLink() {
  const opened = await server.fetch(server.lastEmail(ana.email, "verify_email")?.link ?? "", {
    redirect: "manual",
  });
  expect(opened.status).toBe(302);
  return opened.headers.get("location") ?? "";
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
  {
    device: "phone",
    origin: phoneOrigin,
    language: "en-US",
    locale: "en",
    title: "Email confirmed",
    lead: "You can go back to Tastik now.",
  },
  {
    device: "desktop app",
    origin: desktopOrigin,
    language: "pt-BR,pt;q=0.9",
    locale: "pt-BR",
    title: "E-mail confirmado",
    lead: "Você já pode voltar para o Tastik.",
  },
])(
  "a $device sign-up confirms the address and the link says so in $locale",
  async ({ origin, language, locale, title, lead }) => {
    await signUp({
      [tokenSessionHeader]: "true",
      [appOriginHeader]: origin,
      "accept-language": language,
    });
    const location = await openEmailedLink();
    expect(location).toBe(`/api/auth/email-confirmed?lang=${locale}`);
    const landed = await server.fetch(new URL(location, testOrigin));
    expect(landed.status).toBe(200);
    expect(landed.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const page = await landed.text();
    expect(page).toContain(`<html lang="${locale}"`);
    expect(page).toContain(`<h1>${title}</h1>`);
    expect(page).toContain(`<p>${lead}</p>`);
    expect(page).toContain("--accent: #bb4d00;");
    expect(await emailVerified()).toBe(true);
  },
);

const phoneBrowser =
  "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
const computerBrowser =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

test.each([
  { query: "?lang=en", label: "Open Tastik" },
  { query: "?lang=pt-BR", label: "Abrir o Tastik" },
  { query: "?lang=en&error=TOKEN_EXPIRED", label: "Open Tastik" },
  { query: "?lang=pt-BR&error=INVALID_TOKEN", label: "Abrir o Tastik" },
])("on a phone the page for $query opens the Tastik app", async ({ query, label }) => {
  const landed = await server.fetch(`${testOrigin}/api/auth/email-confirmed${query}`, {
    headers: { "user-agent": phoneBrowser },
  });
  expect(await landed.text()).toContain(`<a class="button" href="tastik://">${label}</a>`);
  const onComputer = await server.fetch(`${testOrigin}/api/auth/email-confirmed${query}`, {
    headers: { "user-agent": computerBrowser },
  });
  expect(await onComputer.text()).not.toContain("tastik://");
});

test("a web sign-up confirms the address and opens the web app", async () => {
  await signUp({ origin: testOrigin });
  expect(await openEmailedLink()).toBe("/app/");
  expect(await emailVerified()).toBe(true);
});
