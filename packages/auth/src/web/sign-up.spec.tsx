import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useAccountPagesTest } from "./testing/screen.tsx";

describe("creating an account on the web", () => {
  const { show } = useAccountPagesTest();
  const heading = () => page.getByRole("heading", { level: 1 });
  const email = () => page.getByRole("textbox", { name: "Email" });
  const password = () => page.getByLabelText("Password");
  const create = () => page.getByRole("button", { name: "Create account" });

  test("creates the account, reports it once, and emails a link to confirm the address", async () => {
    const { account, client, places } = await show("signUp");
    await expect.element(heading()).toHaveTextContent("Create your account");
    await expect.element(page.getByText("At least 8 characters.")).toBeVisible();
    await email().fill("  ana@example.com ");
    await password().fill("correct horse battery");
    await create().click();
    await expect.poll(() => places).toEqual(["signedIn"]);
    expect((await client.session())?.account).toMatchObject({
      email: "ana@example.com",
      emailVerified: false,
    });
    expect(account.lastEmail("ana@example.com", "verify_email")).toBeDefined();
  });

  test("refuses a short password under the password field", async () => {
    const { client } = await show("signUp");
    await email().fill("ana@example.com");
    await password().fill("short");
    await create().click();
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("Use at least 8 characters for the password.");
    expect(
      password().element().compareDocumentPosition(problem.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expect.element(email()).not.toHaveAttribute("aria-invalid");
    expect(await client.session()).toBeNull();
  });

  test("marks the email when it already has an account", async () => {
    const { places } = await show("signUp");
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
    await email().fill("ana@example.com");
    await expect.element(problem).not.toBeInTheDocument();
    expect(places).toEqual([]);
  });

  test("speaks Portuguese", async () => {
    await show("signUp", { locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Crie sua conta");
    await page.getByRole("textbox", { name: "E-mail" }).fill("ana@example.com");
    await page.getByLabelText("Senha").fill("curta");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use pelo menos 8 caracteres na senha.");
    await page.getByRole("link", { name: "Já tem uma conta? Entre" }).click();
    await expect.element(heading()).toHaveTextContent("Entrar");
  });

  test("offers Apple and Google when the product passes them", async () => {
    const { opened } = await show("signUp", { social: ["apple", "google"] });
    await page.getByRole("button", { name: "Continue with Apple" }).click();
    await expect
      .poll(() => opened.map((url) => new URL(url).pathname))
      .toEqual(["/local-sign-in/apple"]);
    await expect.element(page.getByRole("button", { name: "Continue with Apple" })).toBeDisabled();
    await expect.element(create()).toBeDisabled();
  });

  test("keeps the note about the email beside the email field, below Apple and Google", async () => {
    await show("signUp", { social: ["apple", "google"] });
    const google = page.getByRole("button", { name: "Continue with Google" });
    await expect.element(google).toBeVisible();
    const note = page.getByText("Use an email you can read.").element();
    const or = page.getByText("or", { exact: true }).element();
    expect(
      google.element().compareDocumentPosition(or) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(or.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("creates the account inside another flow after coming back from Google, saying which way the person started", async () => {
    const { client, places, opened, started } = await show("accountStep", {
      social: ["apple", "google"],
    });
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect.poll(() => opened).toHaveLength(1);
    expect(started).toEqual(["google"]);
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    await email().fill("ana@example.com");
    await password().fill("correct horse battery");
    await create().click();
    await expect.poll(() => places).toEqual(["signedIn"]);
    expect(started).toEqual(["google", "email"]);
    expect((await client.session())?.account.emailVerified).toBe(false);
  });
});
