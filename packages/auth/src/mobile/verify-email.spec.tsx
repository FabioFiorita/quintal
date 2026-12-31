import { focusManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { AccountClient } from "../client/account.ts";
import { exampleAccount } from "../testing/example-product.ts";
import { useAccountTestScreen } from "./testing/screen.tsx";

const ana = { email: "ana-lima@example.com", password: "correct horse battery" };
const anaOnOneLine = "ana\u2060-\u2060lima\u2060@\u2060example\u2060.\u2060com";
const signUpAna = (client: AccountClient) => client.signUp(ana);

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
    await expect.element(confirmed()).toBeEnabled();
    await account.openLink((await account.lastEmail(ana.email, "verify_email"))!.link);
    await confirmed().click();
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("sends the link again and says so, and says when it couldn't", async () => {
    const { account } = await showVerifyEmail({ before: signUpAna });
    await resend().click();
    await expect.element(page.getByText("A new link is on its way.")).toBeVisible();
    account.failNext(
      "resendVerification",
      exampleAccount.failures.refused(429, { error: "too_many_requests" }),
    );
    await resend().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Too many tries at once. Wait a minute and try again.");
    await expect.element(page.getByText("A new link is on its way.")).not.toBeInTheDocument();
  });

  test("signs out to use a different email", async () => {
    const { client } = await showVerifyEmail({ before: signUpAna });
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.element(page.getByText("Signed out")).toBeVisible();
    expect(await client.session()).toBeNull();
  });

  test("never shows the gate to an account Apple already confirmed", async () => {
    await showVerifyEmail({
      before: async (client, { idToken }) =>
        client.signInWithIdToken({
          provider: "apple",
          idToken: await idToken("apple", {
            subject: "a-1",
            email: "abe@privaterelay.appleid.com",
          }),
        }),
    });
    await expect.element(page.getByText("Signed in")).toBeVisible();
    await expect.element(confirmed()).not.toBeInTheDocument();
  });
});
