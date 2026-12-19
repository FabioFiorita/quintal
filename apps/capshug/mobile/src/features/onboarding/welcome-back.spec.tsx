import { useSession } from "@capshug/client";
import { localPassword } from "@quintal/auth/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { Text } from "react-native";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import OnboardingRoute from "../../app/onboarding.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldCapshugPhones } from "../import/fixtures.ts";
import { EntryGate } from "../paywall/entry-gate.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function CapshugEntry() {
  const session = useSession();
  return (
    <EntryGate
      account={session.data?.account.id}
      verified={session.data?.account.emailVerified === true}
    >
      {({ welcomes, firstScreen }) =>
        welcomes ? <OnboardingRoute /> : <Text>{`Opened ${firstScreen}`}</Text>
      }
    </EntryGate>
  );
}

describe("Capshug welcome back for returning users", () => {
  const { show } = useTestScreen();

  test("opens Welcome back in place of first-run onboarding and moves straight to import after sign-in", async () => {
    await show(<CapshugEntry />, {
      oldApp: oldCapshugPhones.everyday,
      before: (client) => client.signOut(),
    });

    await expect.element(title("Welcome back to Capshug")).toBeVisible();
    await expect
      .element(page.getByText("Your medicines are still safe on this device."))
      .not.toBeInTheDocument();
    await expect
      .element(
        page.getByText(
          "Sign in or create an account to bring over your medicines. Check your schedule until reminders are set up.",
        ),
      )
      .toBeVisible();
    await expect.element(page.getByText("5", { exact: true })).toBeVisible();
    await expect.element(page.getByText("A note from Fábio")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Already bought Pro? Sign in first. If Pro is missing, tap Restore purchases with the Apple Account you used to buy it.",
        ),
      )
      .toBeVisible();

    await button("See what changed").click();
    await expect.element(title("Why an account, and what is new")).toBeVisible();
    await expect.element(page.getByText("Reliable sync and reminders")).toBeVisible();
    await expect.element(page.getByText("Add by photo or voice")).toBeVisible();
    await expect.element(page.getByText("Clearer progress and reports")).toBeVisible();

    await button("Continue to account").click();
    await expect.element(title("Create your account")).toBeVisible();
    const agree = page.getByRole("checkbox", {
      name: "I agree that Capshug can store my medicines and doses to remind me and show my history.",
    });
    await expect.element(agree).not.toBeChecked();
    await button("I already have an account").click();
    await expect.element(agree).not.toBeInTheDocument();
    await expect.element(title("Sign in to your account")).toBeVisible();

    await textbox("Email").fill("you@example.com");
    await textbox("Password").fill(localPassword);
    await button("Sign in").click();

    await expect.element(page.getByText("Opened /import")).toBeVisible();
  });

  test("renders Brazilian Portuguese copy and lets an existing account jump straight to sign-in", async () => {
    await show(<CapshugEntry />, {
      locale: "pt-BR",
      oldApp: oldCapshugPhones.everyday,
      before: (client) => client.signOut(),
    });

    await expect.element(title("Que bom ter você de volta")).toBeVisible();
    await expect.element(page.getByText("Um recado do Fábio")).toBeVisible();
    await expect.element(page.getByText("Fábio, criador do Capshug")).toBeVisible();

    await button("Já tenho conta").click();
    expect(routerNavigations()).toContain("/sign-in");
  });

  test("adjusts the reassurance when the old database waits for a future update", async () => {
    await show(<CapshugEntry />, {
      oldApp: oldCapshugPhones.fourOnly,
      before: (client) => client.signOut(),
    });

    await expect.element(title("Welcome back to Capshug")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Your medicines are still on this device. This version can’t import them yet. Check your schedule and set up reminders manually.",
        ),
      )
      .toBeVisible();
  });
});
