import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SignInRoute from "../../app/sign-in.tsx";
import TwoStepCodeRoute from "../../app/two-step-code.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

async function turnOnTwoStep(client: {
  setUpTwoFactor: (input: { password: string }) => Promise<unknown>;
  confirmTwoFactor: (input: { code: string }) => Promise<unknown>;
}) {
  await client.setUpTwoFactor({ password: localPassword });
  await client.confirmTwoFactor({ code: localAuthenticatorCode });
}

describe("Capshug's sign-in route", () => {
  const { show } = useTestScreen();

  test("asks for the two-step code on its own screen, then records the sign-in", async () => {
    await show(<SignInRoute />, {
      before: async (client) => {
        await turnOnTwoStep(client);
        await client.signOut();
      },
    });
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect.poll(() => routerNavigations()).toEqual(["/two-step-code"]);

    const { client, analytics } = await show(<TwoStepCodeRoute />, {
      before: async (client) => {
        await turnOnTwoStep(client);
        await client.signOut();
        await client.signIn({ email: "you@example.com", password: localPassword });
      },
    });
    await page.getByRole("textbox", { name: "Code" }).fill(localAuthenticatorCode);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect.poll(() => analytics.read().map(({ event }) => event)).toEqual(["signed_in"]);
    expect((await client.session())?.account.twoFactorEnabled).toBe(true);
  });
});
