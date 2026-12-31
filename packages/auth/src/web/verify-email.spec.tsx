import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { AccountClient } from "../client/account.ts";
import { exampleAccount } from "../testing/example-product.ts";
import { useAccountPagesTest } from "./testing/screen.tsx";

const ana = { email: "ana@example.com", password: "correct horse battery" };
const signUpAna = (client: AccountClient) => client.signUp(ana);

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
    await expect.element(confirmed()).toBeEnabled();
    await account.openLink((await account.lastEmail(ana.email, "verify_email"))!.link);
    await confirmed().click();
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("moves on by itself when the person comes back to the tab", async () => {
    const { account } = await show("verifyEmail", { before: signUpAna });
    await expect.element(heading()).toHaveTextContent("Check your email");
    await account.openLink((await account.lastEmail(ana.email, "verify_email"))!.link);
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    await expect.element(page.getByText("Signed in")).toBeVisible();
  });

  test("sends the link again and says so, and says when it couldn't", async () => {
    const { account } = await show("verifyEmail", { before: signUpAna });
    await resend().click();
    await expect.element(page.getByRole("status")).toHaveTextContent("A new link is on its way.");
    account.failNext(
      "resendVerification",
      exampleAccount.failures.refused(429, { error: "too_many_requests" }),
    );
    await resend().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Too many tries at once. Wait a minute and try again.");
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
  });

  test("says when it couldn't check instead of saying the email isn't confirmed", async () => {
    const { account } = await show("verifyEmail", { before: signUpAna });
    await expect.element(heading()).toHaveTextContent("Check your email");
    account.failNext("session", new TypeError("Failed to fetch"));
    await confirmed().click();
    await expect.element(page.getByRole("alert")).toHaveTextContent("Something went wrong.");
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
      before: async (client, { idToken }) =>
        client.signInWithIdToken({
          provider: "google",
          idToken: await idToken("google", { subject: "g-1", email: "gia@example.com" }),
        }),
    });
    await expect.element(page.getByText("Signed in")).toBeVisible();
    await expect.element(heading()).not.toBeInTheDocument();
  });
});
