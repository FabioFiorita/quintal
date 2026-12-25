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

  test("an account without a password is asked to create one first", async () => {
    open("/account", {
      before: (client) => {
        client.signInMethods = async () => ["google"];
      },
    });
    await security();
    await expect
      .element(page.getByText("Two-step sign-in asks for your password. Create a password first."))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Turn on two-step sign-in" }).query()).toBeNull();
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
