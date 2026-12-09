import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { localPassword } from "../client/adapters/local.ts";
import { resetToken } from "../testing/account-client.ts";
import { exampleUserAgents } from "../testing/user-agents.ts";
import { useAccountPagesTest } from "./testing/screen.tsx";

describe("resetting the password on the web", () => {
  const { show } = useAccountPagesTest();
  const heading = () => page.getByRole("heading", { level: 1 });
  const newPassword = () => page.getByLabelText("New password");
  const save = () => page.getByRole("button", { name: "Save password" });

  test("emails a link and says where it went", async () => {
    const { account, places } = await show("forgotPassword");
    await expect.element(heading()).toHaveTextContent("Reset your password");
    await page.getByRole("textbox", { name: "Email" }).fill(" you@example.com ");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("If you@example.com has an Example account, a link is on its way.");
    expect(account.lastEmail("you@example.com", "reset_password")).toBeDefined();
    await page.getByRole("textbox", { name: "Email" }).fill("someone@example.com");
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
    await page.getByRole("link", { name: "Back to sign in" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(places).toEqual(["signIn"]);
  });

  test("says when the address doesn't look right", async () => {
    await show("forgotPassword");
    await page.getByRole("textbox", { name: "Email" }).fill("you@");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email address doesn't look right.");
  });

  test("saves a new password from the emailed link, and only the new one signs in", async () => {
    const { client, places } = await show("resetPassword", {
      before: (client) => client.requestPasswordReset({ email: "you@example.com" }),
      token: (account) => resetToken(account.lastEmail("you@example.com", "reset_password")!.link),
    });
    await expect.element(heading()).toHaveTextContent("Set a new password");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    await newPassword().fill("short");
    await save().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use at least 8 characters for the password.");
    await newPassword().fill("a brand new password");
    await save().click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Your new password is saved. Sign in with it.");
    await page.getByRole("link", { name: "Sign in" }).click();
    expect(places).toEqual(["signIn"]);
    await expect(
      client.signIn({ email: "you@example.com", password: localPassword }),
    ).rejects.toThrow("Refused with HTTP 401: wrong_email_or_password");
    expect(
      await client.signIn({ email: "you@example.com", password: "a brand new password" }),
    ).toHaveProperty("account");
  });

  async function saveNewPassword(options: Parameters<typeof show>[1] = {}) {
    const shown = await show("resetPassword", {
      before: (client) => client.requestPasswordReset({ email: "you@example.com" }),
      token: (account) => resetToken(account.lastEmail("you@example.com", "reset_password")!.link),
      ...options,
    });
    await page.getByLabelText(/^(New password|Nova senha)$/).fill("a brand new password");
    await page.getByRole("button", { name: /^(Save password|Salvar senha)$/ }).click();
    await expect.element(page.getByRole("status")).toBeVisible();
    return shown;
  }

  test.each([
    { browser: "android", locale: "en", open: "Open Example", signIn: "Sign in" },
    { browser: "iPhone", locale: "pt-BR", open: "Abrir o Example", signIn: "Entrar" },
    { browser: "iPad", locale: "en", open: "Open Example", signIn: "Sign in" },
  ] as const)(
    "on $browser in $locale the saved password offers to open the app",
    async ({ browser, locale, open, signIn }) => {
      await saveNewPassword({ locale, userAgent: exampleUserAgents[browser] });
      const button = page.getByRole("link", { name: open });
      await expect.element(button).toBeVisible();
      await expect.element(button).toHaveAttribute("href", "example://");
      await expect.element(page.getByRole("link", { name: signIn, exact: true })).toBeVisible();
    },
  );

  test.each(["windows", "linux", "linuxDesktopApp", "macDesktopApp"] as const)(
    "on a %s computer the saved password offers no app to open",
    async (browser) => {
      await saveNewPassword({ userAgent: exampleUserAgents[browser] });
      await expect.element(page.getByRole("link", { name: "Sign in" })).toBeVisible();
      expect(document.querySelector('a[href="example://"]')).toBeNull();
    },
  );

  test("with a Mac's browser, which an iPad's Safari also sends, the button shows only on a touch screen", async () => {
    await saveNewPassword({ userAgent: exampleUserAgents.mac });
    expect(matchMedia("(pointer: coarse)").matches).toBe(false);
    await expect.element(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    expect(document.querySelector('a[href="example://"]')).toBeNull();
  });

  test("with a Mac's browser on a touch screen, an iPad in Safari's desktop mode, it offers to open the app", async () => {
    const touch = vi
      .spyOn(window, "matchMedia")
      .mockImplementation(
        (query) => ({ matches: query === "(pointer: coarse)", media: query }) as MediaQueryList,
      );
    try {
      await saveNewPassword({ userAgent: exampleUserAgents.mac });
      await expect
        .element(page.getByRole("link", { name: "Open Example" }))
        .toHaveAttribute("href", "example://");
    } finally {
      touch.mockRestore();
    }
  });

  test("says a link that was already used or has expired is dead", async () => {
    await show("resetPassword", { token: "already-used" });
    await newPassword().fill("a brand new password");
    await save().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("This link has expired or was already used. Ask for a new one.");
  });

  test("offers a new link when the address carries no token", async () => {
    const { places } = await show("resetPassword");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("This link has expired or was already used. Ask for a new one.");
    await expect.element(newPassword()).not.toBeInTheDocument();
    await page.getByRole("link", { name: "Email me a link" }).click();
    await expect.element(heading()).toHaveTextContent("Reset your password");
    expect(places).toEqual(["forgotPassword"]);
  });

  test("speaks Portuguese", async () => {
    await show("resetPassword", { locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Criar uma nova senha");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse link expirou ou já foi usado. Peça um novo.");
    await page.getByRole("link", { name: "Me envie um link" }).click();
    await expect.element(heading()).toHaveTextContent("Redefinir sua senha");
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByRole("button", { name: "Me envie um link" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Se you@example.com tiver uma conta no Example, um link está a caminho.");
  });
});
