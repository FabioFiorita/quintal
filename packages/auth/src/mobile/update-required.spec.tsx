import { appVersionGate } from "@quintal/api/client";
import { Linking, TextInput } from "react-native";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useAccountTestScreen } from "./testing/screen.tsx";

const { showUpdateRequired } = useAccountTestScreen();

function oldApp() {
  const answer = new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 });
  const gate = appVersionGate("1.0.0", { send: async () => answer });
  return { gate, askTheServer: () => void gate.fetch("https://example.test/api/things") };
}

async function askedToUpdate() {
  const { gate, askTheServer } = oldApp();
  askTheServer();
  await vi.waitFor(() => expect(gate.updateRequired()).toBe(true));
  return gate;
}

test("shows nothing until the server asks, then covers the screen without clearing what was typed", async () => {
  const { gate, askTheServer } = oldApp();
  await showUpdateRequired(gate, { beside: <TextInput placeholder="Add a thing" /> });
  await page.getByPlaceholder("Add a thing").fill("Basil");
  await expect.element(page.getByPlaceholder("Add a thing")).toHaveValue("Basil");
  expect(page.getByText("Update Example").query()).toBeNull();
  askTheServer();
  await expect.element(page.getByText("Update Example")).toBeVisible();
  await expect.element(page.getByPlaceholder("Add a thing")).toHaveValue("Basil");
});

test("a person asked to update can delete the account through both confirmations, in Portuguese", async () => {
  const { client } = await showUpdateRequired(await askedToUpdate(), { locale: "pt-BR" });
  await page.getByRole("button", { name: "Excluir conta" }).click();
  const asked = page.getByRole("alertdialog", { name: "Excluir sua conta?" });
  await asked.getByRole("button", { name: "Excluir conta" }).click();
  await expect.element(page.getByText("Excluir tudo de vez?")).toBeVisible();
  expect(await client.session()).not.toBeNull();
  await page.getByRole("button", { name: "Excluir de vez" }).click();
  await vi.waitFor(async () => expect(await client.session()).toBeNull());
  await expect.element(page.getByText("Atualize o Example")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Excluir conta" })).not.toBeInTheDocument();
});

test("offers no way out to someone signed out, and says where to update when the App Store link can't open", async () => {
  const openURL = vi.spyOn(Linking, "openURL").mockRejectedValue(new Error("No App Store"));
  await showUpdateRequired(await askedToUpdate(), { signedOut: true });
  await page.getByRole("button", { name: "Open the App Store" }).click();
  await expect
    .element(
      page.getByRole("alertdialog", { name: "Open the App Store app and search for Example." }),
    )
    .toBeVisible();
  expect(openURL).toHaveBeenCalledWith("https://apps.apple.com/app/example");
  expect(page.getByRole("button", { name: "Sign out" }).query()).toBeNull();
  openURL.mockRestore();
});
