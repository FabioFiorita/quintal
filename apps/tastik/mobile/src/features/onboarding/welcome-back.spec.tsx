import { localPassword } from "@quintal/auth/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { useSession } from "@tastik/client";
import { Text } from "react-native";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import WelcomeRoute from "../../app/welcome.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldTastikPhones, skippedMoveNothingYet } from "../import/fixtures.ts";
import { EntryGate } from "../paywall/entry-gate.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const title = (name: string) => page.getByRole("heading", { name, exact: true });

function TastikEntry() {
  const session = useSession();
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {({ welcomes, firstScreen }) =>
        welcomes ? <WelcomeRoute /> : <Text>{`Opened ${firstScreen}`}</Text>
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
          "Your lists are still safe on this device. You can bring them into the new app right after you create your account.",
        ),
      )
      .toBeVisible();
    await expect.element(page.getByText("A note from Fábio")).toBeVisible();

    await button("See what changed").click();
    await expect.element(title("Why an account, and what is new")).toBeVisible();
    await expect.element(page.getByText("iPhone, iPad, Mac and the web")).toBeVisible();
    await expect.element(page.getByText("Reliable sync and sharing")).toBeVisible();
    await expect.element(page.getByText("Smart ways to add items")).toBeVisible();

    await button("Continue to account").click();
    await expect.element(title("Create your account")).toBeVisible();
    await button("I already have an account").click();
    await expect.element(title("Sign in to your account")).toBeVisible();

    await textbox("Email").fill("you@example.com");
    await textbox("Password").fill(localPassword);
    await button("Sign in").click();

    await expect.element(page.getByText("Opened /import")).toBeVisible();
  });

  test("renders Brazilian Portuguese copy and lets an existing account jump straight to sign-in", async () => {
    await show(<TastikEntry />, {
      locale: "pt-BR",
      oldApp: oldTastikPhones.everyday,
      before: (client) => client.signOut(),
    });

    await expect.element(title("Que bom ter você de volta")).toBeVisible();
    await expect.element(page.getByText("Um recado do Fábio")).toBeVisible();
    await expect.element(page.getByText("Fábio, criador do Tastik")).toBeVisible();

    await button("Já tenho conta").click();
    expect(routerNavigations()).toContain("/sign-in");
  });

  test("adjusts the reassurance when the old database waits for a coming update", async () => {
    await show(<TastikEntry />, {
      oldApp: skippedMoveNothingYet,
      before: (client) => client.signOut(),
    });

    await expect.element(title("Welcome back to Tastik")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Your lists are still safe on this device. A coming update will bring them into the new app.",
        ),
      )
      .toBeVisible();
  });
});
