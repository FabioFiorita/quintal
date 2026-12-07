import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const words = {
  en: {
    menu: "Your account: you@example.com",
    account: "Account",
    signOut: "Sign out",
    paywall: "Subscribe to keep your lists",
    signIn: "Sign in",
  },
  "pt-BR": {
    menu: "Sua conta: you@example.com",
    account: "Conta",
    signOut: "Sair",
    paywall: "Assine para guardar suas listas",
    signIn: "Entrar",
  },
} as const;

describe.each([1280, 320])("the account menu in the page header at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });

  test.each(["en", "pt-BR"] as const)(
    "shows the account as one avatar button that opens Account and Sign out, in %s",
    async (locale) => {
      const w = words[locale];
      open("/", { subscribed: false, locale });
      await expect.element(heading()).toHaveTextContent(w.paywall);
      const header = page.getByRole("banner");
      await expect
        .element(header.getByRole("button", { name: w.signOut, exact: true }))
        .not.toBeInTheDocument();
      await expect
        .element(header.getByRole("link", { name: w.account, exact: true }))
        .not.toBeInTheDocument();
      expect(document.documentElement.scrollWidth).toBe(width);

      await header.getByRole("button", { name: w.menu }).click();
      await page.getByRole("menuitem", { name: w.account }).click();
      await expect.element(heading()).toHaveTextContent(w.account);

      const client = open("/", { subscribed: false, locale });
      await page.getByRole("banner").getByRole("button", { name: w.menu }).click();
      await page.getByRole("menuitem", { name: w.signOut }).click();
      await expect.element(heading()).toHaveTextContent(w.signIn);
      expect(await client.session()).toBeNull();
    },
  );
});
