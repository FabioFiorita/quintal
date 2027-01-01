import { sandboxPassword } from "@quintal/api/sandbox/address";
import { useSession, useSignOut } from "@tastik/client";
import { Text, View } from "react-native";
import { MainAction } from "../../ui/index.ts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import WelcomeRoute from "../../app/welcome.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldTastikPhones } from "../import/fixtures.ts";
import { EntryGate } from "../paywall/entry-gate.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function TastikEntry() {
  const session = useSession();
  const signOut = useSignOut();
  return (
    <EntryGate account={session.data?.account}>
      {({ welcomes, firstScreen }) =>
        welcomes ? (
          <WelcomeRoute />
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

describe("Tastik welcome back for returning users", () => {
  const { show } = useTestScreen();

  test("opens Welcome back in place of first-run onboarding and moves straight to import after sign-in", async () => {
    await show(<TastikEntry />, {
      oldApp: oldTastikPhones.everyday,
      before: (client) => client.signOut(),
    });

    await expect.element(title("Welcome back to Tastik")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "After you sign in, you can choose whether to add these lists to your account.",
        ),
      )
      .toBeVisible();
    await expect.element(page.getByText("A note from Fábio")).toBeVisible();

    await button("See what changed").click();
    await expect.element(title("Why an account, and what is new")).toBeVisible();
    await expect.element(page.getByText("iPhone, iPad and the web")).toBeVisible();
    await expect.element(page.getByText("Sharing your lists")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Type or dictate a few things at once, and each becomes its own item. Organize uses AI to tidy longer notes.",
        ),
      )
      .toBeVisible();

    await button("Continue to account").click();
    await expect
      .element(
        page.getByText(
          "After you sign in, you can add these lists to your account or skip this step.",
        ),
      )
      .toBeVisible();
    await expect.element(title("Create your account")).toBeVisible();
    await button("I already have an account").click();
    await expect.element(title("Sign in to your account")).toBeVisible();

    await textbox("Email").fill("you@example.com");
    await textbox("Password").fill(sandboxPassword);
    await button("Sign in").click();

    await expect.element(page.getByText("Opened /import")).toBeVisible();
  });

  test("signing out shows the first run, not Welcome back, while the old data is still on the phone", async () => {
    await show(<TastikEntry />, { oldApp: oldTastikPhones.everyday });
    await expect.element(page.getByText("Opened /import")).toBeVisible();

    await button("Sign out").click();

    await expect.element(button("Get started")).toBeVisible();
    await expect.element(button("I already have an account")).toBeVisible();
    await expect.element(title("Welcome back to Tastik")).not.toBeInTheDocument();
  });
});
