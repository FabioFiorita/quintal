import { useSession } from "@capshug/client";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import { Text, View } from "react-native";
import { MainAction } from "../../ui/index.ts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import OnboardingRoute from "../../app/welcome.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldCapshugPhones } from "../import/fixtures.ts";
import { EntryGate } from "../paywall/entry-gate.tsx";
import { useSignOutHere } from "../reminders/device.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function CapshugEntry() {
  const session = useSession();
  const signOut = useSignOutHere();
  return (
    <EntryGate account={session.data?.account}>
      {({ welcomes, firstScreen }) =>
        welcomes ? (
          <OnboardingRoute />
        ) : (
          <View>
            <Text>{`Opened ${firstScreen}`}</Text>
            <MainAction label="Sign out" onPress={() => signOut.mutate()} />
          </View>
        )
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
          "Bought Pro before? It still counts. You can restore it right after you sign in.",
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
    await button("Back").click();
    await expect.element(title("Why an account, and what is new")).toBeVisible();
    await button("Continue to account").click();
    const agree = page.getByRole("checkbox", {
      name: "I agree that Capshug can store my medicines and doses to remind me and show my history.",
    });
    await expect.element(agree).not.toBeChecked();
    await button("I already have an account").click();
    await expect.element(agree).not.toBeInTheDocument();
    await expect.element(title("Sign in to your account")).toBeVisible();

    await textbox("Email").fill("you@example.com");
    await textbox("Password").fill(sandboxPassword);
    await button("Sign in").click();

    await expect.element(page.getByText("Opened /import")).toBeVisible();
  });

  test("signing out shows the first run, not Welcome back, while the old data is still on the phone", async () => {
    await show(<CapshugEntry />, { oldApp: oldCapshugPhones.everyday });
    await expect.element(page.getByText("Opened /import")).toBeVisible();

    await button("Sign out").click();

    await expect.element(button("Get started")).toBeVisible();
    await expect.element(button("I already have an account")).toBeVisible();
    await expect.element(title("Welcome back to Capshug")).not.toBeInTheDocument();
  });
});
