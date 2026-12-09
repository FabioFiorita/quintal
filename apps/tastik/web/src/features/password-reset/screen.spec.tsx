import { localPassword } from "@quintal/auth/client/local";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const phoneBrowser =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([1280, 320])("resetting the password at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const newPassword = () => page.getByLabelText("New password");
  const save = () => page.getByRole("button", { name: "Save", exact: true });

  test("emails a link, saves a new password from it once, and signs in with the new one", async () => {
    const client = open("/sign-in", { signedOut: true });
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect.element(heading()).toHaveTextContent("Reset your password");
    expect(document.documentElement.scrollWidth).toBe(width);
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(
        "If you@example.com has a Tastik account, a link is on its way. It works for 1 hour.",
      );
    const link = client.lastEmail("you@example.com", "reset_password")?.link ?? "";
    const token = new URL(link).pathname.split("/").at(-1);

    await state.router.router.navigate({ to: "/reset-password", search: { token } });
    await expect.element(heading()).toHaveTextContent("Set a new password");
    await newPassword().fill("a brand new password");
    await save().click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Your new password is saved. Sign in with it.");
    expect(document.querySelector('a[href^="tastik:"]')).toBeNull();

    await state.router.router.navigate({ to: "/sign-in" });
    await state.router.router.navigate({ to: "/reset-password", search: { token } });
    await newPassword().fill("another new password");
    await save().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("This link has expired or was already used. Ask for a new one.");

    await state.router.router.navigate({ to: "/sign-in" });
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
    await page.getByLabelText("Password").fill("a brand new password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("says a link that was already used or has expired is dead, and offers a new one", async () => {
    open("/reset-password?error=INVALID_TOKEN", { signedOut: true });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("This link has expired or was already used. Ask for a new one.");
    await expect.element(newPassword()).not.toBeInTheDocument();
    await page.getByRole("link", { name: "Email me a link" }).click();
    await expect.element(heading()).toHaveTextContent("Reset your password");
  });

  test.each([
    { locale: "en", open: "Open Tastik", saved: "Your new password is saved. Sign in with it." },
    {
      locale: "pt-BR",
      open: "Abrir o Tastik",
      saved: "Sua senha nova está salva. Entre com ela.",
    },
  ] as const)(
    "on a phone's browser in $locale, the saved password offers to open the Tastik app",
    async ({ locale, open: openApp, saved }) => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(phoneBrowser);
      const client = open("/forgot-password", { signedOut: true, locale });
      await page.getByRole("textbox", { name: /^(Email|E-mail)$/ }).fill("you@example.com");
      await page.getByRole("button", { name: /^(Email me a link|Enviar link)$/ }).click();
      await expect.element(page.getByRole("status")).toBeVisible();
      const link = client.lastEmail("you@example.com", "reset_password")?.link ?? "";
      const token = new URL(link).pathname.split("/").at(-1);
      await state.router.router.navigate({ to: "/reset-password", search: { token } });
      await page.getByLabelText(/^(New password|Senha nova)$/).fill("a brand new password");
      await page.getByRole("button", { name: /^(Save|Salvar)$/ }).click();
      await expect.element(page.getByRole("status")).toHaveTextContent(saved);
      await expect
        .element(page.getByRole("link", { name: openApp }))
        .toHaveAttribute("href", "tastik://");
      expect(document.documentElement.scrollWidth).toBe(width);
    },
  );

  test("speaks Portuguese", async () => {
    open("/forgot-password", { signedOut: true, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Redefinir a senha");
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(
        "Se you@example.com tiver uma conta no Tastik, um link está a caminho. Ele vale por 1 hora.",
      );
  });
});
