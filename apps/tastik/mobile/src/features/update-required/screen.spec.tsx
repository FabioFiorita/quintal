import { appVersionGate } from "@quintal/api/client";
import { Linking, TextInput } from "react-native";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { UpdateRequiredScreen } from "./screen.tsx";

async function askedToUpdate() {
  const answer = new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 });
  const gate = appVersionGate("5.0.0", async () => answer);
  void gate.fetch("https://tastik.test/api/lists");
  await vi.waitFor(() => expect(gate.updateRequired()).toBe(true));
  return gate;
}

describe("Update required", () => {
  const { show } = useTestScreen();

  test("PLT-17: an app the server asks to update shows one screen whose only button opens the App Store, in English and Portuguese", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const gate = await askedToUpdate();
    await show(<UpdateRequiredScreen gate={gate} />);
    const screen = page.getByRole("dialog");
    await expect.element(screen.getByText("Update Tastik")).toBeVisible();
    await expect
      .element(screen.getByText("This version is too old to sync your lists."))
      .toBeVisible();
    await screen.getByRole("button", { name: "Open the App Store" }).click();

    await show(<UpdateRequiredScreen gate={gate} />, { locale: "pt-BR" });
    await expect.element(page.getByText("Atualize o Tastik")).toBeVisible();
    await page.getByRole("button", { name: "Abrir a App Store" }).click();
    expect(openURL.mock.calls).toEqual([
      ["https://apps.apple.com/app/id6459197048"],
      ["https://apps.apple.com/app/id6459197048"],
    ]);
    openURL.mockRestore();
  });

  test("PLT-17: shows nothing until the server asks, then covers the screen without clearing what was typed", async () => {
    const answer = new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 });
    const gate = appVersionGate("5.0.0", async () => answer);
    await show(
      <>
        <TextInput placeholder="Add an item" />
        <UpdateRequiredScreen gate={gate} />
      </>,
    );
    await page.getByPlaceholder("Add an item").fill("Basil");
    await expect.element(page.getByPlaceholder("Add an item")).toHaveValue("Basil");
    expect(page.getByText("Update Tastik").query()).toBeNull();
    void gate.fetch("https://tastik.test/api/lists");
    await expect.element(page.getByText("Update Tastik")).toBeVisible();
    await expect.element(page.getByPlaceholder("Add an item")).toHaveValue("Basil");
  });
});
