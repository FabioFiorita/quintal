import { sandboxPassword } from "@quintal/api/sandbox/address";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { resetToken } from "../testing/account-client.ts";
import type { ExampleSandbox } from "../testing/example-sandbox.ts";
import { exampleUserAgents } from "../testing/user-agents.ts";
import { useAccountPagesTest } from "./testing/screen.tsx";

async function emailedToken({ lastEmail }: ExampleSandbox) {
  return resetToken((await lastEmail("you@example.com", "reset_password"))!.link);
}

describe("resetting the password on the web", () => {
  const { show } = useAccountPagesTest();
  const heading = () => page.getByRole("heading", { level: 1 });
  const newPassword = () => page.getByLabelText("New password");
  const save = () => page.getByRole("button", { name: "Save" });

  test("emails a link and says where it went", async () => {
    const { account, places } = await show("forgotPassword");
    await expect.element(heading()).toHaveTextContent("Reset your password");
    await page.getByRole("textbox", { name: "Email" }).fill(" you@example.com ");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(
        "If you@example.com has a Example account, a link is on its way. It works for 1 hour.",
      );
    expect(await account.lastEmail("you@example.com", "reset_password")).not.toBeNull();
    await page.getByRole("textbox", { name: "Email" }).fill("someone@example.com");
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
    await page.getByRole("link", { name: "Back to sign in" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(places).toEqual(["signIn"]);
  });

  test("saves a new password from the emailed link, and only the new one signs in", async () => {
    const { client, places } = await show("resetPassword", {
      before: (client) => client.requestPasswordReset({ email: "you@example.com" }),
      token: emailedToken,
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
      client.signIn({ email: "you@example.com", password: sandboxPassword }),
    ).rejects.toThrow("Example API returned HTTP 401: wrong_email_or_password");
    expect(
      await client.signIn({ email: "you@example.com", password: "a brand new password" }),
    ).toHaveProperty("account");
  });

  async function saveNewPassword(options: Parameters<typeof show>[1] = {}) {
    const shown = await show("resetPassword", {
      before: (client) => client.requestPasswordReset({ email: "you@example.com" }),
      token: emailedToken,
      ...options,
    });
    await page.getByLabelText(/^(New password|Senha nova)$/).fill("a brand new password");
    await page.getByRole("button", { name: /^(Save|Salvar)$/ }).click();
    await expect.element(page.getByRole("status")).toBeVisible();
    return shown;
  }

  test("on Android the saved password offers to open the app", async () => {
    await saveNewPassword({ locale: "en", userAgent: exampleUserAgents["android"] });
    const button = page.getByRole("link", { name: "Open Example" });
    await expect.element(button).toBeVisible();
    await expect.element(button).toHaveAttribute("href", "example://");
    await expect.element(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  });
});
