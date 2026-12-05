import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("two-step sign-in at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const section = () => page.getByRole("form", { name: "Two-step sign-in" });
  const security = (name = "Security") => page.getByRole("tab", { name }).click();

  async function turnOn() {
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await section().getByLabelText("Your password").fill(localPassword);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.element(page.getByRole("img", { name: "Two-step sign-in" })).toBeVisible();
    await expect.element(page.getByText("Or type this key: LOCALSECRET")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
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

  test("asks for the code after the password, and accepts a backup code once", async () => {
    open("/account");
    await security();
    await turnOn();
    await page.getByRole("button", { name: "Done" }).click();
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Two-step sign-in");
    expect(document.documentElement.scrollWidth).toBe(width);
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

  test("speaks Portuguese", async () => {
    open("/account", { locale: "pt-BR" });
    await security("Segurança");
    await expect.element(page.getByText(/Está desligada\./)).toBeVisible();
    await page.getByRole("button", { name: "Ativar a verificação em duas etapas" }).click();
    await expect
      .element(page.getByText("Digite sua senha para mudar a verificação em duas etapas."))
      .toBeVisible();
  });
});
