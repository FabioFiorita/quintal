import { describe, expect, test } from "vitest";
import { resetPasswordPage } from "./reset-password.ts";
import { exampleResetPasswordWording, testOrigin } from "./testing.ts";

const page = resetPasswordPage({
  translate: (locale, key) => exampleResetPasswordWording[locale][key],
  brand: { name: "Example", accent: "#0f766e", onAccent: "#ffffff" },
});

async function open(query: string, headers: Record<string, string> = {}) {
  const response = page(new Request(`${testOrigin}/reset-password${query}`, { headers }));
  return { response, html: await response.text() };
}

function visibleState(html: string) {
  return [...html.matchAll(/data-state="(\w+)"( hidden| role="status" hidden)?>/g)]
    .filter(([, , hidden]) => hidden === undefined)
    .map(([, state]) => state);
}

describe("the reset password page", () => {
  test.each([
    { lang: "en", title: "Set a new password", label: "New password", action: "Save" },
    { lang: "pt-BR", title: "Criar uma senha nova", label: "Senha nova", action: "Salvar" },
  ])("asks for a new password in $lang", async ({ lang, title, label, action }) => {
    const { response, html } = await open(`?token=abc&lang=${lang}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(html).toContain(`<html lang="${lang}"`);
    expect(html).toContain(`<title>${title} · Example</title>`);
    expect(html).toContain(`<label for="password">${label}</label>`);
    expect(html).toContain(`<button type="submit">${action}</button>`);
    expect(html).toContain('minlength="8" maxlength="128"');
    expect(visibleState(html)).toEqual(["choose"]);
  });

  test("without a language in the link it follows the browser's language", async () => {
    const { html } = await open("?token=abc", { "accept-language": "pt-BR,pt;q=0.9" });
    expect(html).toContain('<html lang="pt-BR"');
    expect(html).toContain("<h1>Criar uma senha nova</h1>");
  });

  test.each(["", "?error=INVALID_TOKEN", "?token=abc&error=INVALID_TOKEN"])(
    "a link without a usable token says it expired: %s",
    async (query) => {
      const { response, html } = await open(query);
      expect(visibleState(html)).toEqual(["expired"]);
      expect(html).not.toContain("<form");
      expect(html).not.toContain("<script");
      expect(response.headers.get("content-security-policy")).not.toContain("script-src");
      expect(html).toContain("<title>This link has expired · Example</title>");
      expect(html).toContain("<p>Go back to Example and request a new one.</p>");
    },
  );

  test("runs only its own script and sends the form nowhere without it", async () => {
    const { response, html } = await open("?token=abc");
    const policy = response.headers.get("content-security-policy") ?? "";
    const nonce = /script-src 'nonce-([\w-]+)'/.exec(policy)?.[1];
    expect(nonce).toBeDefined();
    expect(html).toContain(`<script nonce="${nonce}">`);
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("form-action 'none'");
    expect(html.match(/<script/g)).toHaveLength(1);
    const again = await open("?token=abc");
    expect(again.response.headers.get("content-security-policy")).not.toBe(policy);
  });

  test("never writes what the link carries into the page", async () => {
    const { html } = await open(
      '?token="><script>alert(1)</script>&lang="><b>x</b>&error=<img src=x>',
    );
    expect(html).toContain('<html lang="en"');
    expect(html).not.toContain("alert(1)");
    expect(html).not.toContain("<b>x</b>");
    expect(html).not.toContain("<img");
    expect(visibleState(html)).toEqual(["expired"]);
  });

  test("uses the product's own dark accent, or one mixed from its accent", async () => {
    const { html } = await open("?token=abc");
    expect(html).toContain("--mark: color-mix(in oklab, var(--accent) 55%, #ffffff);");
    const own = resetPasswordPage({
      translate: (locale, key) => exampleResetPasswordWording[locale][key],
      brand: { name: "Example", accent: "#0f766e", onAccent: "#fff", darkAccent: "#5eead4" },
    });
    const ownHtml = await own(new Request(`${testOrigin}/reset-password?token=abc`)).text();
    expect(ownHtml).toContain("--mark: #5eead4;");
  });

  test("escapes the product's name and wording", async () => {
    const escaping = resetPasswordPage({
      translate: () => `Tom & "Jerry" <b>`,
      brand: { name: "<Fish & Chips>", accent: '#000"><x', onAccent: "#fff" },
    });
    const html = await escaping(new Request(`${testOrigin}/reset-password?token=abc`)).text();
    expect(html).toContain("<h1>Tom &amp; &quot;Jerry&quot; &lt;b&gt;</h1>");
    expect(html).toContain('<p class="brand">&lt;Fish &amp; Chips&gt;</p>');
    expect(html).not.toContain("<Fish");
    expect(html).not.toContain("<b>");
  });
});
