import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { SignInScreen } from "./screen.tsx";

type LocalClient = Awaited<ReturnType<ReturnType<typeof useTestScreen>["show"]>>["client"];

async function turnOnTwoStep(client: LocalClient) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("sign-in on the phone", () => {
  const { show } = useTestScreen();

  async function signIn(password: string) {
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }

  async function enterCode(code: string) {
    await page.getByRole("textbox", { name: "Code" }).fill(code);
    await page.getByRole("button", { name: "Continue" }).click();
  }

  test("asks for the authenticator code after the password when two-step is on", async () => {
    const { client, analytics } = await show(<SignInScreen />, {
      signedOut: true,
      before: turnOnTwoStep,
    });
    await signIn(localPassword);
    await expect.element(page.getByRole("heading")).toHaveTextContent("Two-step sign-in");
    expect(await client.session()).toBeNull();
    await enterCode("000000");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That code isn't right. Check the app and try again.");
    await enterCode(localAuthenticatorCode);
    await expect.poll(() => analytics.read().map(({ event }) => event)).toEqual(["signed_in"]);
    expect((await client.session())?.account.email).toBe("you@example.com");
  });

  test("accepts a backup code instead of the authenticator code", async () => {
    const { client } = await show(<SignInScreen />, { signedOut: true, before: turnOnTwoStep });
    await signIn(localPassword);
    await enterCode("local-backup-3");
    await expect.poll(() => client.session()).not.toBeNull();
  });

  test("says when the password is wrong", async () => {
    await show(<SignInScreen />, { signedOut: true });
    await signIn("not the password");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("That email and password don't match.");
  });

  test("shows a missing email under the email field, not the password", async () => {
    await show(<SignInScreen />, { signedOut: true });
    await page.getByText("New to Tastik? Create an account").click();
    await page.getByLabelText("Password").fill("long enough");
    await page.getByRole("button", { name: "Create account" }).click();
    const problem = page.getByRole("alert");
    await expect.element(problem).toHaveTextContent("That email address doesn't look right.");
    const password = page.getByLabelText("Password").element();
    expect(
      problem.element().compareDocumentPosition(password) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("shows an email that already has an account under the email field", async () => {
    await show(<SignInScreen />, { signedOut: true });
    await page.getByText("New to Tastik? Create an account").click();
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill("long enough");
    await page.getByRole("button", { name: "Create account" }).click();
    const problem = page.getByRole("alert");
    await expect
      .element(problem)
      .toHaveTextContent("There's already an account with that email. Sign in instead.");
    const password = page.getByLabelText("Password").element();
    expect(
      problem.element().compareDocumentPosition(password) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("says when the password is wrong, in Portuguese", async () => {
    await show(<SignInScreen />, { signedOut: true, locale: "pt-BR" });
    await page.getByRole("textbox", { name: "E-mail" }).fill("you@example.com");
    await page.getByLabelText("Senha").fill("not the password");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Esse e-mail e essa senha não combinam.");
  });
});
