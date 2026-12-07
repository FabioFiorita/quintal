import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "./testing.tsx";

const links = {
  en: [
    ["Privacy", "https://tastik.fabiofiorita.com/privacy"],
    ["Terms", "https://tastik.fabiofiorita.com/terms"],
    ["Support", "https://tastik.fabiofiorita.com/support"],
    ["For AI assistants", "https://tastik.fabiofiorita.com/assistants"],
  ],
  "pt-BR": [
    ["Privacidade", "https://tastik.fabiofiorita.com/pt-BR/privacy"],
    ["Termos", "https://tastik.fabiofiorita.com/pt-BR/terms"],
    ["Suporte", "https://tastik.fabiofiorita.com/pt-BR/support"],
    ["Para assistentes de IA", "https://tastik.fabiofiorita.com/pt-BR/assistants"],
  ],
} as const;

describe.each([1280, 320])("the footer at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const footer = () => page.getByRole("contentinfo");
  const heading = () => page.getByRole("heading", { level: 1 });

  test.each(["en", "pt-BR"] as const)(
    "in %s, links to the site's pages in a new tab while signed out",
    async (locale) => {
      open("/", { locale, signedOut: true });
      await expect.element(heading()).toBeVisible();
      for (const [name, href] of links[locale]) {
        const link = footer().getByRole("link", { name, exact: true });
        await expect.element(link).toHaveAttribute("href", href);
        await expect.element(link).toHaveAttribute("target", "_blank");
      }
      expect(document.documentElement.scrollWidth).toBe(width);
    },
  );

  test.each(["en", "pt-BR"] as const)(
    "in %s, leaves the lists without a footer, links to the same pages from Account, and Support writes an email",
    async (locale) => {
      open("/", { locale });
      await expect.element(heading()).toBeVisible();
      expect(footer().query()).toBeNull();
      await state.router.router.navigate({ to: "/account" });
      await expect.element(heading()).toHaveTextContent(locale === "en" ? "Account" : "Conta");
      expect(footer().query()).toBeNull();
      const [privacy, terms, support, [, guidePath]] = links[locale];
      const guide = [locale === "en" ? "How to connect" : "Como conectar", guidePath] as const;
      const linked = async ([name, href]: readonly [string, string]) => {
        const link = page.getByRole("main").getByRole("link", { name, exact: true });
        await expect.element(link).toHaveAttribute("href", href);
        await expect.element(link).toHaveAttribute("target", "_blank");
      };
      for (const link of [privacy, terms]) await linked(link);
      const write = page.getByRole("main").getByRole("link", { name: support[0], exact: true });
      await expect.element(write).toHaveAttribute("href", "mailto:support@tastik.fabiofiorita.com");
      await expect.element(write).not.toHaveAttribute("target");
      await page.getByRole("tab", { name: locale === "en" ? "Assistants" : "Assistentes" }).click();
      await linked(guide);
      expect(document.documentElement.scrollWidth).toBe(width);
    },
  );

  test("sits at the bottom of the window on a short screen", async () => {
    open("/forgot-password", { signedOut: true });
    await expect.element(footer()).toBeVisible();
    expect(footer().element().getBoundingClientRect().bottom).toBe(window.innerHeight);
  });
});
