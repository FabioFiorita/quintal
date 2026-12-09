import { appVersionGate } from "@quintal/api/client";
import { Linking, TextInput } from "react-native";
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

  test("PLT-16: shows nothing until the server asks, then covers the screen without clearing what was typed", async () => {
    const answer = new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 });
    const gate = appVersionGate("6.0.0", { send: async () => answer });
    await show(
      <>
        <TextInput placeholder="Add a medicine" />
        <UpdateRequiredScreen gate={gate} />
      </>,
    );
    await page.getByPlaceholder("Add a medicine").fill("Losartana");
    await expect.element(page.getByPlaceholder("Add a medicine")).toHaveValue("Losartana");
    expect(page.getByText("Update Capshug").query()).toBeNull();
    void gate.fetch("https://capshug.test/api/medicines");
    await expect.element(page.getByText("Update Capshug")).toBeVisible();
    await expect.element(page.getByPlaceholder("Add a medicine")).toHaveValue("Losartana");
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

  test("PLT-16: a person asked to update can delete the account through both confirmations, in Portuguese", async () => {
    const gate = await askedToUpdate();
    const { client } = await show(<UpdateRequiredScreen gate={gate} />, { locale: "pt-BR" });
    await page.getByRole("button", { name: "Apagar conta" }).click();
    const asked = page.getByRole("alertdialog", { name: "Apagar sua conta?" });
    await asked.getByRole("button", { name: "Apagar conta" }).click();
    await expect.element(page.getByText("Apagar tudo de vez?")).toBeVisible();
    expect(await client.session()).not.toBeNull();
    await page.getByRole("button", { name: "Apagar de vez" }).click();
    await vi.waitFor(async () => expect(await client.session()).toBeNull());
    await expect.element(page.getByText("Atualize o Capshug")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Apagar conta" }))
      .not.toBeInTheDocument();
  });

  test("PLT-16: offers no way out to someone signed out, and says where to update when the App Store link can't open", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockRejectedValue(new Error("No App Store"));
    const gate = await askedToUpdate();
    await show(<UpdateRequiredScreen gate={gate} />, { signedIn: false });
    await expect.element(page.getByText("Update Capshug")).toBeVisible();
    await page.getByRole("button", { name: "Open the App Store" }).click();
    await expect
      .element(
        page.getByRole("alertdialog", { name: "Open the App Store app and search for Capshug." }),
      )
      .toBeVisible();
    expect(page.getByRole("button", { name: "Sign out" }).query()).toBeNull();
    openURL.mockRestore();
  });
});
