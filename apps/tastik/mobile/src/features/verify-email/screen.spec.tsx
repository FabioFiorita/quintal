import type { CreateStarterList } from "@tastik/contracts";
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
    await page.getByRole("button", { name: "Usar outro e-mail" }).click();
    await expect.poll(() => client.session()).toBeNull();
  });

  test("Use a different email keeps this device's answers and edited list, so the first run picks up at the account step", async () => {
    const answers = {
      lists_most: ["packing"],
      shares_with: ["just_me"],
      gets_in_way: [],
      found_us: ["google"],
    };
    const trip: CreateStarterList = {
      id: "00000000-0000-4000-8000-0000000000d1",
      name: "Trip",
      kind: "simple",
      icon: "luggage",
      color: "sky",
      items: [{ name: "Passport" }],
    };
    const { client, onboarding, starterList } = await show(<VerifyEmailRoute />, {
      before: (client) => client.signUp(ana).then(() => undefined),
      onboardingLeftAt: { step: "save_list", answers },
      starterListLeft: trip,
    });
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect.poll(() => client.session()).toBeNull();
    expect(await onboarding.saved()).toEqual({ step: "save_list", answers });
    expect(await starterList.saved()).toEqual(trip);
  });
});
