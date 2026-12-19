import { appVersionGate } from "@quintal/api/client";
import { Linking } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { UpdateRequiredScreen } from "./screen.tsx";

async function askedToUpdate() {
  const answer = new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 });
  const gate = appVersionGate("6.0.0", { send: async () => answer });
  void gate.fetch("https://capshug.test/api/medicines");
  await vi.waitFor(() => expect(gate.updateRequired()).toBe(true));
  return gate;
}

describe("Update required", () => {
  const { show } = useTestScreen();

  test("PLT-16: an app the server asks to update shows one screen whose only button opens the App Store, in English and Portuguese", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const gate = await askedToUpdate();
    await show(<UpdateRequiredScreen gate={gate} />);
    const screen = page.getByRole("dialog");
    await expect.element(screen.getByText("Update Capshug")).toBeVisible();
    await expect
      .element(screen.getByText("This version is too old to sync your medicines."))
      .toBeVisible();
    await screen.getByRole("button", { name: "Open the App Store" }).click();

    await show(<UpdateRequiredScreen gate={gate} />, { locale: "pt-BR" });
    await expect.element(page.getByText("Atualize o Capshug")).toBeVisible();
    await page.getByRole("button", { name: "Abrir a App Store" }).click();
    expect(openURL.mock.calls).toEqual([
      ["https://apps.apple.com/app/id1580757092"],
      ["https://apps.apple.com/app/id1580757092"],
    ]);
    openURL.mockRestore();
  });

  test("PLT-16: a person asked to update can still sign out, and the screen stays for the old build", async () => {
    const gate = await askedToUpdate();
    const { client } = await show(<UpdateRequiredScreen gate={gate} />);
    await page.getByRole("button", { name: "Sign out" }).click();
    const asked = page.getByRole("alertdialog", { name: "Sign out of you@example.com?" });
    await asked.getByRole("button", { name: "Sign out" }).click();
    await vi.waitFor(async () => expect(await client.session()).toBeNull());
    await expect.element(page.getByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
    await expect.element(page.getByText("Update Capshug")).toBeVisible();
  });
});
