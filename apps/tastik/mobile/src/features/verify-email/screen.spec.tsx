import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import VerifyEmailRoute from "../../app/verify-email.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const ana = { email: "ana@example.com", password: "correct horse battery" };

describe("Tastik's Check your email route", () => {
  const { show } = useTestScreen();

  test("speaks Tastik's Portuguese and signs out to use a different email", async () => {
    const { client } = await show(<VerifyEmailRoute />, {
      locale: "pt-BR",
      before: (client) => client.signUp(ana).then(() => undefined),
    });
    await page.getByRole("button", { name: "Reenviar link" }).click();
    await expect.element(page.getByText("Outro link está a caminho.")).toBeVisible();
    await page.getByRole("link", { name: "Usar outro e-mail" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });
});
