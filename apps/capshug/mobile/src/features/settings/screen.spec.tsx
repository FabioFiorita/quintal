import { Linking } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import SecurityRoute from "../../app/account/security.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's Settings", () => {
  const { show } = useTestScreen();

  test("SUB-9: shows when the plan renews, and Manage subscription opens the store", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    await show(<AccountRoute />, { subscribedUntil: "2027-01-04T15:00:00.000Z" });
    await expect
      .element(page.getByText("Your subscription renews on January 4, 2027."))
      .toBeVisible();
    await page.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/account/subscriptions");
    await show(<SecurityRoute />, { subscribedUntil: "2027-01-04T15:00:00.000Z" });
    await page.getByRole("button", { name: "Delete account" }).click();
    const asked = page.getByRole("alertdialog", { name: "Delete your account?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "Capshug deletes you@example.com and every medicine, dose and refill in it. This can't be undone. Your subscription keeps renewing until you cancel it.",
      );
    await asked.getByRole("button", { name: "Manage subscription" }).click();
    expect(openURL).toHaveBeenCalledTimes(2);
    openURL.mockRestore();
  });
});
