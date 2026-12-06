import { CapshugApiError, useSubscription } from "@capshug/client";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { Text } from "react-native";
import { useTestScreen } from "../../testing/screen.tsx";
import { EntryGate } from "./entry-gate.tsx";

function Opened({ firstScreen }: { firstScreen: string }) {
  useSubscription();
  return <Text>{`Opened ${firstScreen}`}</Text>;
}

function SignedInApp() {
  return (
    <EntryGate signedIn onboarded>
      {({ firstScreen }) => <Opened firstScreen={firstScreen} />}
    </EntryGate>
  );
}

describe("opening the app while signed in", () => {
  const { show } = useTestScreen();

  test("a subscription check the server can't answer offers Try again instead of opening Today", async () => {
    await show(<SignedInApp />, {
      before: async (client) => {
        client.failNext(
          "subscription",
          new CapshugApiError(503, { error: "subscription_check_failed" }),
        );
      },
    });
    await expect
      .element(page.getByText("Capshug couldn't check your subscription just now. Try again."))
      .toBeVisible();
    await expect.element(page.getByText("Opened /")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("Opened /")).toBeVisible();
  });

  test("a lapsed account whose medicines don't load offers Try again before choosing the paywall", async () => {
    await show(<SignedInApp />, {
      before: async (client) => {
        client.lapse();
        client.failNext("listMedicines", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Your medicines didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("Opened /subscribe")).toBeVisible();
  });
});
