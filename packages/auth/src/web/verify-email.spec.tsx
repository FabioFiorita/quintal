import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { localIdToken } from "../client/adapters/local.ts";
import { Refused } from "../testing/example-product.ts";
import { useAccountPagesTest } from "./testing/screen.tsx";

const ana = { email: "ana@example.com", password: "correct horse battery" };
const signUpAna = (client: { signUp: (input: typeof ana) => Promise<unknown> }) =>
  client.signUp(ana).then(() => undefined);

describe("confirming the email on the web", () => {
  const { show } = useAccountPagesTest();
  const heading = () => page.getByRole("heading", { level: 1 });
  const confirmed = () => page.getByRole("button", { name: "I've confirmed" });
  const resend = () => page.getByRole("button", { name: "Resend link" });

  test("names the address and keeps the gate while the email is unconfirmed", async () => {
    await show("verifyEmail", { before: signUpAna });
    await expect.element(heading()).toHaveTextContent("Check your email");
    await expect
      .element(
        page.getByText("We sent a confirmation link to ana@example.com. Open it to continue."),
      )
      .toBeVisible();
    await confirmed().click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Not confirmed yet. Check your spam folder or resend the link.");
    await expect.element(heading()).toHaveTextContent("Check your email");
  });

  test("moves on when the person says they confirmed and the link was opened", async () => {
    const { account } = await show("verifyEmail", { before: signUpAna });
    await expect.element(heading()).toHaveTextContent("Check your email");
    await account.openLink(account.lastEmail(ana.email, "verify_email")!.link);
    await confirmed().click();
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("moves on by itself when the person comes back to the tab", async () => {
    const { account } = await show("verifyEmail", { before: signUpAna });
    await expect.element(heading()).toHaveTextContent("Check your email");
    await account.openLink(account.lastEmail(ana.email, "verify_email")!.link);
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("sends the link again and says so, and says when it couldn't", async () => {
    const { account, failNext } = await show("verifyEmail", { before: signUpAna });
    const first = account.lastEmail(ana.email, "verify_email");
    await resend().click();
    await expect.element(page.getByRole("status")).toHaveTextContent("A new link is on its way.");
    expect(account.lastEmail(ana.email, "verify_email")).not.toEqual(first);
    failNext("resendVerification", new Refused(429, "too_many_requests"));
    await resend().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Something went wrong. Try again.");
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
  });

  test("says when it couldn't check instead of saying the email isn't confirmed", async () => {
    const { failNext } = await show("verifyEmail", { before: signUpAna });
    await expect.element(heading()).toHaveTextContent("Check your email");
    failNext("session", new TypeError("Failed to fetch"));
    await confirmed().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Something went wrong. Try again.");
    await expect.element(heading()).toHaveTextContent("Check your email");
  });

  test("signs out to use a different email", async () => {
    const { client, places } = await show("verifyEmail", { before: signUpAna });
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.element(heading()).toHaveTextContent("Sign in");
    expect(places).toEqual(["signIn"]);
    expect(await client.session()).toBeNull();
  });

  test("never shows the gate to an account Google already confirmed", async () => {
    await show("verifyEmail", {
      before: (client) =>
        client
          .signInWithIdToken({
            provider: "google",
            idToken: localIdToken("google", { subject: "g-1", email: "gia@example.com" }),
          })
          .then(() => undefined),
    });
    await expect.element(page.getByText("Signed in")).toBeVisible();
    await expect.element(heading()).not.toBeInTheDocument();
  });

  test("speaks Portuguese", async () => {
    await show("verifyEmail", { before: signUpAna, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Confirme seu e-mail");
    await expect
      .element(
        page.getByText(
          "Enviamos um link de confirmação para ana@example.com. Abra para continuar.",
        ),
      )
      .toBeVisible();
    await page.getByRole("button", { name: "Já confirmei" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Ainda não confirmado. Veja o spam ou reenvie o link.");
    await page.getByRole("button", { name: "Reenviar link" }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Um novo link está a caminho.");
    await expect.element(page.getByRole("button", { name: "Usar outro e-mail" })).toBeVisible();
  });
});
