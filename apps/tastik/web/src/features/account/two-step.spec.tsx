import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe("two-step sign-in", () => {
  const { open } = useTestApp(320);
  const heading = () => page.getByRole("heading", { level: 1 });
  const section = () => page.getByRole("form", { name: "Two-step sign-in" });
  const security = (name = "Security") => page.getByRole("tab", { name }).click();

  async function turnOn() {
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await section().getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByRole("img", { name: "Two-step sign-in" })).toBeVisible();
    await expect.element(page.getByText("Or type this key: LOCALSECRET")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(320);
    await section().getByLabelText("Code").fill(localAuthenticatorCode);
    await page.getByRole("button", { name: "Turn on", exact: true }).click();
    await expect.element(page.getByText("Save your backup codes")).toBeVisible();
  }

  test("turns on with the password and an authenticator code, then shows the backup codes", async () => {
    const client = open("/account");
    await security();
    await expect.element(page.getByText(/It's off\./)).toBeVisible();
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await section().getByLabelText("Your password").fill("not the password");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("That password isn't right.");
    await page.getByRole("button", { name: "Cancel" }).click();
    await turnOn();
    const codes = page.getByRole("list", { name: "Save your backup codes" }).getByRole("listitem");
    await expect.element(codes.first()).toHaveTextContent("local-backup-1");
    expect(codes.elements()).toHaveLength(10);
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(page.getByText(/It's on\./)).toBeVisible();
    expect((await client.session())?.account.twoFactorEnabled).toBe(true);
  });

  test("a click outside the account window keeps the backup codes on screen", async () => {
    open("/");
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Account" }).click();
    await security();
    await turnOn();
    await userEvent.click(document.body, { position: { x: 2, y: 2 }, force: true });
    await expect.element(page.getByText("local-backup-1", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(page.getByText(/It's on\./)).toBeVisible();
  });

  test("asks for the code after the password, and accepts a backup code once", async () => {
    open("/account");
    await security();
    await turnOn();
    await page.getByRole("button", { name: "Done" }).click();
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await page.getByRole("button", { name: "I already have an account" }).click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Two-step sign-in");
    expect(document.documentElement.scrollWidth).toBe(320);
    await page.getByRole("textbox", { name: "Code" }).fill("000000");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    await page.getByRole("textbox", { name: "Code" }).fill("local-backup-1");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("turns off with the password", async () => {
    const client = open("/account");
    await security();
    await turnOn();
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await section().getByLabelText("Your password").fill(localPassword);
    await section().getByRole("button", { name: "Turn off two-step sign-in" }).click();
    await expect.element(page.getByText(/It's off\./)).toBeVisible();
    expect((await client.session())?.account.twoFactorEnabled).toBe(false);
  });
});

describe("two-step sign-in's checks", () => {
  const { open } = useTestApp(1280);
  const words = {
    en: {
      security: "Security",
      title: "Two-step sign-in",
      turnOn: "Turn on two-step sign-in",
      password: "Your password",
      next: "Continue",
      code: "Code",
      confirm: "Turn on",
      wrongPassword: "That password isn't right.",
      wrongCode: "That code isn't right. Check the app and try again.",
    },
    "pt-BR": {
      security: "Segurança",
      title: "Verificação em duas etapas",
      turnOn: "Ativar a verificação em duas etapas",
      password: "Sua senha",
      next: "Continuar",
      code: "Código",
      confirm: "Ativar",
      wrongPassword: "Essa senha não está certa.",
      wrongCode: "Esse código não está certo. Confira o app e tente de novo.",
    },
  } as const;

  test.each(["en", "pt-BR"] as const)(
    "refuses a blank password and a blank code on their fields, and clears each once typed, in %s",
    async (locale) => {
      const w = words[locale];
      const client = open("/account", { locale });
      const section = page.getByRole("form", { name: w.title });
      await page.getByRole("tab", { name: w.security }).click();
      await page.getByRole("button", { name: w.turnOn }).click();

      const password = section.getByLabelText(w.password);
      await section.getByRole("button", { name: w.next }).click();
      await expect.element(section.getByRole("alert")).toHaveTextContent(w.wrongPassword);
      await expect.element(password).toHaveAttribute("aria-invalid", "true");
      await expect.element(password).toHaveAccessibleDescription(w.wrongPassword);
      await password.fill(localPassword);
      await expect.element(section.getByRole("alert")).not.toBeInTheDocument();
      await expect.element(password).not.toHaveAttribute("aria-invalid");
      await section.getByRole("button", { name: w.next }).click();

      const code = section.getByRole("textbox", { name: w.code });
      await expect.element(code).toBeVisible();
      await section.getByRole("button", { name: w.confirm, exact: true }).click();
      await expect.element(section.getByRole("alert")).toHaveTextContent(w.wrongCode);
      await expect.element(code).toHaveAttribute("aria-invalid", "true");
      await expect.element(code).toHaveAccessibleDescription(w.wrongCode);
      await code.fill("1");
      await expect.element(section.getByRole("alert")).not.toBeInTheDocument();
      await expect.element(code).not.toHaveAttribute("aria-invalid");
      expect((await client.session())?.account.twoFactorEnabled).toBe(false);
    },
  );
});

describe("two-step sign-in without a password", () => {
  const { open } = useTestApp(1280);
  const words = {
    en: {
      security: "Security",
      needsPassword: "Two-step sign-in asks for your password. Create a password first.",
      turnOn: "Turn on two-step sign-in",
      create: "Create a password",
      confirm: "Create a password?",
      send: "Send the link",
      sent: "We sent the link to you@example.com.",
    },
    "pt-BR": {
      security: "Segurança",
      needsPassword: "A verificação em duas etapas pede sua senha. Crie uma senha primeiro.",
      turnOn: "Ativar a verificação em duas etapas",
      create: "Criar uma senha",
      confirm: "Criar uma senha?",
      send: "Enviar o link",
      sent: "Enviamos o link para you@example.com.",
    },
  } as const;

  test.each(["en", "pt-BR"] as const)(
    "asks to create a password first, as the phone does, in %s",
    async (locale) => {
      const w = words[locale];
      open("/account", {
        locale,
        before: (client) => {
          client.signInMethods = async () => ["google"];
        },
      });
      await page.getByRole("tab", { name: w.security }).click();
      await expect.element(page.getByText(w.needsPassword)).toBeVisible();
      expect(page.getByRole("button", { name: w.turnOn }).elements()).toHaveLength(0);
      await page.getByRole("button", { name: w.create, exact: true }).first().click();
      const asked = page.getByRole("alertdialog", { name: w.confirm });
      await asked.getByRole("button", { name: w.send }).click();
      await expect.element(page.getByText(w.sent).first()).toBeVisible();
    },
  );
});
