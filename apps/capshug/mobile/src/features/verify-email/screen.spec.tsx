import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import VerifyEmailRoute from "../../app/verify-email.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const ana = { email: "ana@example.com", password: "correct horse battery" };
const thisPhone = {
  id: "0f0e0d0c-0b0a-4908-8706-050403020100",
  pushToken: "ExponentPushToken[phone]",
  platform: "ios",
  language: "pt-BR",
  criticalAlertsEnabled: false,
} as const;

describe("Capshug's Check your email route", () => {
  const { show } = useTestScreen();

  test("speaks Capshug's Portuguese, and signing out removes this phone from reminders", async () => {
    const { client } = await show(<VerifyEmailRoute />, {
      locale: "pt-BR",
      before: async (client) => {
        await client.signUp(ana);
        await client.registerDevice(thisPhone);
      },
    });
    await page.getByRole("button", { name: "Reenviar link" }).click();
    await expect.element(page.getByText("Outro link está a caminho.")).toBeVisible();
    await page.getByRole("button", { name: "Usar outro e-mail" }).click();
    await expect.poll(() => client.session()).toBeNull();
    await client.signIn(ana);
    expect(await client.listDevices()).toEqual([]);
  });
});
