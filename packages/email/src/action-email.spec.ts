import { expect, test } from "vitest";
import { actionEmail, type ActionEmailContent } from "./index.ts";

const brand = { name: "Example", accent: "#bb4d00", onAccent: "#fffbeb" };

const content: ActionEmailContent = {
  locale: "pt-BR",
  subject: "Confirme seu e-mail no Example",
  preheader: "Falta um passo para terminar sua conta.",
  heading: "Confirme seu e-mail",
  intro: "Confirme este endereço para terminar sua conta no Example.",
  action: { label: "Confirmar e-mail", url: "https://example.test/verify?token=abc&next=/app" },
  fallback: "Se o botão não funcionar, copie este link no navegador:",
  ignore: "Se você não criou uma conta, pode ignorar este e-mail.",
};

test("the HTML names its language on the document and on the content", () => {
  const { html } = actionEmail(brand, content);
  expect(html).toContain('<html lang="pt-BR" dir="ltr"');
  expect(html).toContain('<div lang="pt-BR" dir="ltr"');
  expect(html).toContain("<title>Confirme seu e-mail no Example</title>");
});

test("every layout table is presentational and there is one heading", () => {
  const { html } = actionEmail(brand, content);
  const tables = html.match(/<table\b[^>]*>/g) ?? [];
  expect(tables.length).toBeGreaterThan(0);
  for (const table of tables) expect(table).toContain('role="presentation"');
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toContain(">Confirme seu e-mail</h1>");
});

test("the preheader comes first and stays hidden", () => {
  const { html } = actionEmail(brand, content);
  const preheader = html.indexOf("Falta um passo para terminar sua conta.");
  expect(preheader).toBeGreaterThan(html.indexOf("<body"));
  expect(preheader).toBeLessThan(html.indexOf("<h1"));
  expect(html).toMatch(/<div style="display:none;[^"]*">Falta um passo/);
});

test("the button links to the action in the brand color, with the link spelled out below it", () => {
  const { html } = actionEmail(brand, content);
  const escapedUrl = "https://example.test/verify?token=abc&amp;next=/app";
  expect(html).toContain(`<a href="${escapedUrl}"`);
  expect(html).toMatch(/<a href="[^"]+"[^>]*color:#fffbeb;[^>]*>Confirmar e-mail<\/a>/);
  expect(html).toContain('bgcolor="#bb4d00"');
  expect(html).toContain("Se o botão não funcionar, copie este link no navegador:");
  expect(html).toMatch(
    new RegExp(`<p [^>]*monospace[^>]*>${escapedUrl.replace(/[?/.]/g, "\\$&")}</p>`),
  );
  expect(html.match(/<a\b/g)).toHaveLength(1);
});

test("the plain-text part reads on its own with the full link", () => {
  expect(actionEmail(brand, content).text).toBe(
    [
      "Confirme seu e-mail",
      "Confirme este endereço para terminar sua conta no Example.",
      "Confirmar e-mail:\nhttps://example.test/verify?token=abc&next=/app",
      "Se você não criou uma conta, pode ignorar este e-mail.",
      "— Example",
    ].join("\n\n"),
  );
});

test("text from people and products can't add markup", () => {
  const hostile = `<script>alert("x")</script> & 'quoted'`;
  const { html, subject, text } = actionEmail(
    { ...brand, name: hostile },
    {
      ...content,
      subject: hostile,
      preheader: hostile,
      heading: hostile,
      intro: hostile,
      action: { label: hostile, url: `https://example.test/?q="><script>x</script>` },
      fallback: hostile,
      ignore: hostile,
    },
  );
  expect(html).not.toContain("<script");
  expect(html).not.toContain(`"x"`);
  expect(html).not.toContain("'quoted'");
  expect(html).toContain(
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quoted&#39;",
  );
  expect(subject).toBe(hostile);
  expect(text).toContain(hostile);
});

test("the button refuses links that aren't web pages", () => {
  expect(() =>
    actionEmail(brand, { ...content, action: { label: "Open", url: "javascript:alert(1)" } }),
  ).toThrow("An email button only links to web pages, not javascript: URLs.");
});

test("the card has one even border, with no coloured bar on an edge", () => {
  const { html } = actionEmail(brand, content);
  expect(html).not.toMatch(/border-(top|right|bottom|left):\s*\d+px solid #bb4d00/);
  expect(html).toContain("border:1px solid");
});
