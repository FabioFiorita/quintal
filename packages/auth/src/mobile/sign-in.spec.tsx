import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { localAuthenticatorCode, localPassword } from "../client/adapters/local.ts";
import type { AccountClient } from "../client/account.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

async function turnOnTwoStep(client: AccountClient) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("sign-in on the phone", () => {
  const { showSignIn } = useAccountTestScreen();

  async function signIn(
    password: string,
    { email = "Email", label = "Password", submit = "Sign in" } = {},
  ) {
    await page.getByRole("textbox", { name: email }).fill("you@example.com");
    await page.getByLabelText(label).fill(password);
    await page.getByRole("button", { name: submit }).click();
  }

  async function enterCode(code: string, { label = "Code", submit = "Continue" } = {}) {
    await page.getByRole("textbox", { name: label }).fill(code);
    await page.getByRole("button", { name: submit }).click();
  }

  function above(problem: ReturnType<typeof page.getByRole>, field: Element) {
    return problem.element().compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING;
  }

  test("asks for the authenticator code after the password when two-step is on", async () => {
    const { client, signedIn } = await showSignIn({ before: turnOnTwoStep });
    await signIn(localPassword);
    await expect.element(page.getByRole("heading")).toHaveTextContent("Two-step sign-in");
    expect(await client.session()).toBeNull();
    await enterCode("000000");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    expect(signedIn).toEqual([]);
    await enterCode(localAuthenticatorCode);
    await expect.poll(() => signedIn).toEqual(["signed_in"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("asks for the code in Portuguese", async () => {
    await showSignIn({ before: turnOnTwoStep, locale: "pt-BR" });
    await signIn(localPassword, { email: "E-mail", label: "Senha", submit: "Entrar" });
    await expect.element(page.getByRole("heading")).toHaveTextContent("Verificação em duas etapas");
    await enterCode("000000", { label: "Código", submit: "Continuar" });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse código não está certo. Confira o app e tente de novo.");
  });

  test("accepts a backup code instead of the authenticator code", async () => {
    const { client } = await showSignIn({ before: turnOnTwoStep });
    await signIn(localPassword);
    await enterCode("local-backup-3");
    await expect.poll(() => client.session()).not.toBeNull();
  });

  test("signs in and reports it once", async () => {
    const { client, signedIn } = await showSignIn();
    await signIn(localPassword);
    await expect.poll(() => client.session()).not.toBeNull();
    expect(signedIn).toEqual(["signed_in"]);
  });

  test("says when the password is wrong", async () => {
    await showSignIn();
    await signIn("not the password");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
  });

  test("says when the password is wrong, in Portuguese", async () => {
    await showSignIn({ locale: "pt-BR" });
    await signIn("not the password", { email: "E-mail", label: "Senha", submit: "Entrar" });
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse e-mail e essa senha não combinam.");
  });

  test("shows a missing email under the email field, not the password", async () => {
    await showSignIn();
    await page.getByText("New to Example? Create an account").click();
    await page.getByLabelText("Password").fill("long enough");
    await page.getByRole("button", { name: "Create account" }).click();
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email address doesn't look right.");
    expect(above(problem, page.getByLabelText("Password").element())).toBeTruthy();
  });

  test("shows an email that already has an account under the email field", async () => {
    await showSignIn();
    await page.getByText("New to Example? Create an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill("long enough");
    await page.getByRole("button", { name: "Create account" }).click();
    const problem = page.getByRole("alert");
    await expect
      .element(problem)
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
    expect(above(problem, page.getByLabelText("Password").element())).toBeTruthy();
  });

  test("asks for a longer password before creating the account, in Portuguese", async () => {
    const { client } = await showSignIn({ locale: "pt-BR" });
    await page.getByText("Novo no Example? Crie uma conta").click();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Crie sua conta");
    await page.getByRole("textbox", { name: "E-mail" }).fill("new@example.com");
    await page.getByLabelText("Senha").fill("short");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Use pelo menos 8 caracteres na senha.");
    expect(await client.session()).toBeNull();
  });

  test("emails a reset link and says where it went", async () => {
    await showSignIn();
    await page.getByText("Forgot password?").click();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Reset your password");
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect
      .element(page.getByText("If you@example.com has an Example account, a link is on its way."))
      .toBeVisible();
    await page.getByText("Back to sign in").click();
    await expect.element(page.getByRole("heading")).toHaveTextContent("Sign in");
  });

  test("emails a reset link, in Portuguese", async () => {
    await showSignIn({ locale: "pt-BR" });
    await page.getByText("Esqueceu a senha?").click();
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByRole("button", { name: "Me envie um link" }).click();
    await expect
      .element(
        page.getByText("Se you@example.com tiver uma conta no Example, um link está a caminho."),
      )
      .toBeVisible();
  });

  test("shows the product's logo under its name when the product passes one", async () => {
    await showSignIn({ brand: { name: "Example", logo: <span>E</span> } });
    await expect.element(page.getByLabelText("Example")).toHaveTextContent("E");
  });
});
