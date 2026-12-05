import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("creating an account at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = () => page.getByRole("textbox", { name: "Email" });
  const password = () => page.getByLabelText("Password");
  const create = () => page.getByRole("button", { name: "Create account" });

  test("creates the account, opens the list asked for, and emails a link to confirm the address", async () => {
    const client = open("/sign-up?next=%2Flists%2Fkitchen", { signedOut: true });
    await expect.element(heading()).toHaveTextContent("Create your account");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect
      .element(page.getByRole("button", { name: "Show or hide your lists" }))
      .toBeVisible();
    expect(state.router.router.state.location.pathname).toBe("/lists/kitchen");
    expect(await client.session()).toEqual({
      account: {
        id: "local-2",
        email: "ana@example.com",
        name: "",
        emailVerified: false,
        twoFactorEnabled: false,
      },
    });
    expect(client.lastEmail("ana@example.com", "verify_email")).toBeDefined();
  });

  test("refuses a short password and an email that already has an account", async () => {
    open("/sign-up", { signedOut: true });
    await email().fill("ana@example.com");
    await password().fill("short");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use at least 8 characters for the password.");
    await email().fill("you@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
  });

  test("marks the email when it already has an account", async () => {
    open("/sign-up", { signedOut: true });
    await email().fill("you@example.com");
    await password().fill("correct horse battery");
    await create().click();
    const problem = page.getByRole("alert");
    await expect
      .element(problem)
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
    await expect.element(email()).toHaveAttribute("aria-invalid", "true");
    expect(
      problem.element().compareDocumentPosition(password().element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("asks to confirm the email on the account page and sends the link again", async () => {
    const client = open("/sign-up", { signedOut: true });
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Account" }).click();
    const account = page.getByRole("dialog", { name: "Account" });
    await expect
      .element(account.getByText("Confirm your email with the link Tastik sent you."))
      .toBeVisible();
    const first = client.lastEmail("ana@example.com", "verify_email");
    await account.getByRole("button", { name: "Send the link again" }).click();
    await expect
      .element(account.getByRole("status"))
      .toHaveTextContent("A new link is on its way.");
    expect(client.lastEmail("ana@example.com", "verify_email")).not.toEqual(first);
  });

  test("speaks Portuguese", async () => {
    open("/sign-up", { signedOut: true, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Crie sua conta");
    await page.getByRole("textbox", { name: "E-mail" }).fill("ana@example.com");
    await page.getByLabelText("Senha").fill("curta");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use pelo menos 8 caracteres na senha.");
  });
});
