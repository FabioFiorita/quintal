import { appVersionGate } from "@quintal/api/client";
import { Linking } from "react-native";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useAccountTestScreen } from "./testing/screen.tsx";

const { showSettings, showUpdateRequired } = useAccountTestScreen();
const googlePlay = "https://play.google.com/store/apps/details?id=com.example";

test("an Android phone rates and updates the app on Google Play", async () => {
  const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
  await showSettings("help");
  await page.getByText("Rate Example").click();
  expect(openURL).toHaveBeenLastCalledWith(googlePlay);

  openURL.mockRejectedValue(new Error("No Google Play"));
  const send = async () => Response.json({ error: "app_update_required" }, { status: 426 });
  const gate = appVersionGate("1.0.0", { send });
  void gate.fetch("https://example.test/api/things");
  await vi.waitFor(() => expect(gate.updateRequired()).toBe(true));
  await showUpdateRequired(gate, { signedOut: true });
  await page.getByRole("button", { name: "Open Google Play" }).click();
  await expect
    .element(
      page.getByRole("alertdialog", { name: "Open the Google Play app and search for Example." }),
    )
    .toBeVisible();
  openURL.mockRestore();
});
