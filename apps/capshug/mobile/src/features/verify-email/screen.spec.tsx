import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import VerifyEmailRoute from "../../app/verify-email.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const ana = { email: "ana@example.com", password: "correct horse battery" };

describe("Capshug's Check your email route", () => {
  const { show } = useTestScreen();

  test("names the address, sends the link again and keeps the gate until it's opened", async () => {
    const { client } = await show(<VerifyEmailRoute />, {
      before: (client) => client.signUp(ana).then(() => undefined),
    });
    await expect
      .element(
        page.getByText("We sent a confirmation link to ana@example.com. Open it to continue."),
      )
      .toBeVisible();
    await page.getByRole("button", { name: "I've confirmed" }).click();
    await expect
      .element(page.getByText("Not confirmed yet. Check your spam folder or resend the link."))
      .toBeVisible();
    const first = client.lastEmail(ana.email, "verify_email");
    await page.getByRole("button", { name: "Resend link" }).click();
    await expect.element(page.getByText("A new link is on its way.")).toBeVisible();
    expect(client.lastEmail(ana.email, "verify_email")).not.toEqual(first);
    await client.openLink(client.lastEmail(ana.email, "verify_email")!.link);
    await page.getByRole("button", { name: "I've confirmed" }).click();
    await expect.poll(async () => (await client.session())?.account.emailVerified).toBe(true);
    await expect
      .element(page.getByText("Not confirmed yet. Check your spam folder or resend the link."))
      .not.toBeInTheDocument();
  });

  test("signs out to use a different email", async () => {
    const { client } = await show(<VerifyEmailRoute />, {
      before: (client) => client.signUp(ana).then(() => undefined),
    });
    await page.getByRole("link", { name: "Use a different email" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("speaks Portuguese", async () => {
    await show(<VerifyEmailRoute />, {
      locale: "pt-BR",
      before: (client) => client.signUp(ana).then(() => undefined),
    });
    await expect
      .element(
        page.getByText(
          "Enviamos um link de confirmação para ana@example.com. Abra para continuar.",
        ),
      )
      .toBeVisible();
    await page.getByRole("button", { name: "Já confirmei" }).click();
    await expect
      .element(page.getByText("Ainda não confirmado. Veja o spam ou reenvie o link."))
      .toBeVisible();
    await page.getByRole("button", { name: "Reenviar link" }).click();
    await expect.element(page.getByText("Outro link está a caminho.")).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Usar outro e-mail" })).toBeVisible();
  });
});
