import { focusManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { localIdToken } from "../client/adapters/local.ts";
import { Refused } from "../testing/example-product.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

const ana = { email: "ana-lima@example.com", password: "correct horse battery" };
const anaOnOneLine = "ana\u2060-\u2060lima\u2060@\u2060example\u2060.\u2060com";
const signUpAna = (client: { signUp: (input: typeof ana) => Promise<unknown> }) =>
  client.signUp(ana).then(() => undefined);

describe("confirming the email on the phone", () => {
  const { showVerifyEmail } = useAccountTestScreen();
  const confirmed = () => page.getByRole("button", { name: "I've confirmed" });
  const resend = () => page.getByRole("button", { name: "Resend link" });
  const lead = () =>
    page.getByText(`We sent a confirmation link to ${anaOnOneLine}. Open it to continue.`);

  afterEach(() => focusManager.setFocused(undefined));

  test("names the address, kept on one line, and keeps the gate while the email is unconfirmed", async () => {
    await showVerifyEmail({ before: signUpAna });
    await expect.element(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await expect.element(lead()).toBeVisible();
    await confirmed().click();
    await expect
      .element(page.getByText("Not confirmed yet. Check your spam folder or resend the link."))
      .toBeVisible();
    await expect.element(lead()).toBeVisible();
  });

  test("moves on when the person says they confirmed and the link was opened", async () => {
    const { account } = await showVerifyEmail({ before: signUpAna });
    await expect.element(lead()).toBeVisible();
    await account.openLink(account.lastEmail(ana.email, "verify_email")!.link);
    await confirmed().click();
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("moves on by itself when the person comes back to the app", async () => {
    const { account } = await showVerifyEmail({ before: signUpAna });
    await expect.element(lead()).toBeVisible();
    focusManager.setFocused(false);
    await account.openLink(account.lastEmail(ana.email, "verify_email")!.link);
    focusManager.setFocused(true);
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("sends the link again and says so, and says when it couldn't", async () => {
    const { account, failNext } = await showVerifyEmail({ before: signUpAna });
    const first = account.lastEmail(ana.email, "verify_email");
    await resend().click();
    await expect.element(page.getByText("A new link is on its way.")).toBeVisible();
    expect(account.lastEmail(ana.email, "verify_email")).not.toEqual(first);
    failNext("resendVerification", new Refused(429, "too_many_requests"));
    await resend().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Something went wrong. Try again.");
    await expect.element(page.getByText("A new link is on its way.")).not.toBeInTheDocument();
  });

  test("says when it couldn't check instead of saying the email isn't confirmed", async () => {
    const { failNext } = await showVerifyEmail({ before: signUpAna });
    await expect.element(lead()).toBeVisible();
    failNext("session", new TypeError("Failed to fetch"));
    await confirmed().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Something went wrong. Try again.");
    await expect.element(lead()).toBeVisible();
  });

  test("signs out to use a different email", async () => {
    const { client } = await showVerifyEmail({ before: signUpAna });
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.element(page.getByText("Signed out")).toBeVisible();
    expect(await client.session()).toBeNull();
  });

  test("never shows the gate to an account Apple already confirmed", async () => {
    await showVerifyEmail({
      before: (client) =>
        client
          .signInWithIdToken({
            provider: "apple",
            idToken: localIdToken("apple", {
              subject: "a-1",
              email: "abe@privaterelay.appleid.com",
            }),
          })
          .then(() => undefined),
    });
    await expect.element(page.getByText("Signed in")).toBeVisible();
    await expect.element(confirmed()).not.toBeInTheDocument();
  });

  test("speaks Portuguese", async () => {
    await showVerifyEmail({ before: signUpAna, locale: "pt-BR" });
    await expect
      .element(
        page.getByText(
          `Enviamos um link de confirmação para ${anaOnOneLine}. Abra para continuar.`,
        ),
      )
      .toBeVisible();
    await page.getByRole("button", { name: "Já confirmei" }).click();
    await expect
      .element(page.getByText("Ainda não confirmado. Veja o spam ou reenvie o link."))
      .toBeVisible();
    await page.getByRole("button", { name: "Reenviar link" }).click();
    await expect.element(page.getByText("Um novo link está a caminho.")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Usar outro e-mail" })).toBeVisible();
  });
});
