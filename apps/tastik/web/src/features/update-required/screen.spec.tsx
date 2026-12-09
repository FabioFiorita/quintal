import { appVersionGate } from "@quintal/api/client";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const downloads = "https://tastik.fabiofiorita.com/download";
const downloadsPtBr = "https://tastik.fabiofiorita.com/pt-BR/download";

const askingToUpdate = () =>
  appVersionGate("5.0.0", {
    send: async () =>
      new Response(JSON.stringify({ error: "app_update_required" }), { status: 426 }),
  });
const askToUpdate = (gate: ReturnType<typeof appVersionGate>) =>
  void gate.fetch("https://tastik.test/api/lists");

describe.each([1100, 320])("the Mac app asked to update at %i pixels", (width) => {
  const { state, open } = useTestApp(width);

  test("PLT-17: covers the app with one button that opens the download page, and keeps what was typed underneath", async () => {
    const gate = askingToUpdate();
    open("/", { desktop: true, versionGate: gate });
    await page.getByRole("button", { name: "New list" }).first().click();
    await page.getByRole("button", { name: "Name it" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Groceries");
    expect(page.getByText("Update Tastik").query()).toBeNull();

    askToUpdate(gate);
    const screen = page.getByRole("alertdialog", { name: "Update Tastik" });
    await expect.element(screen).toBeVisible();
    await expect
      .element(screen)
      .toHaveAccessibleDescription("This version is too old to sync your lists.");
    await userEvent.keyboard("{Escape}");
    await expect.element(screen).toBeVisible();
    await screen.getByRole("button", { name: "Download the new version" }).click();
    expect(state.opened).toEqual([downloads]);
    await expect.element(screen).toBeVisible();
    await expect
      .element(page.getByRole("textbox", { name: "Name", exact: true, includeHidden: true }))
      .toHaveValue("Groceries");
  });

  test("PLT-17: speaks Portuguese", async () => {
    const gate = askingToUpdate();
    open("/", { desktop: true, versionGate: gate, locale: "pt-BR" });
    askToUpdate(gate);
    const screen = page.getByRole("alertdialog", { name: "Atualize o Tastik" });
    await expect.element(screen).toBeVisible();
    await screen.getByRole("button", { name: "Baixar a nova versão" }).click();
    expect(state.opened).toEqual([downloadsPtBr]);
  });
});

describe("the way out of the Mac app asked to update", () => {
  const { state, open } = useTestApp(1100);

  test("PLT-17: signing out still works, and the screen stays for the old build", async () => {
    const gate = askingToUpdate();
    open("/", { desktop: true, versionGate: gate });
    await expect.element(page.getByRole("button", { name: "New list" }).first()).toBeVisible();
    askToUpdate(gate);
    const screen = page.getByRole("alertdialog", { name: "Update Tastik" });
    await screen.getByRole("button", { name: "Sign out" }).click();
    await expect.poll(() => state.client.session()).toBeNull();
    await expect.element(screen.getByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
    await expect.element(screen).toBeVisible();
  });

  test("PLT-17: deleting the account still works through both confirmations, in Portuguese", async () => {
    const gate = askingToUpdate();
    open("/", { desktop: true, versionGate: gate, locale: "pt-BR" });
    await expect.element(page.getByRole("button", { name: "Nova lista" }).first()).toBeVisible();
    askToUpdate(gate);
    const screen = page.getByRole("alertdialog", { name: "Atualize o Tastik" });
    await screen.getByRole("button", { name: "Apagar conta" }).click();
    await page
      .getByRole("alertdialog", { name: "Apagar sua conta?" })
      .getByRole("button", { name: "Apagar conta" })
      .click();
    const last = page.getByRole("alertdialog", { name: "Apagar tudo de vez?" });
    await expect.element(last).toBeVisible();
    expect(await state.client.session()).not.toBeNull();
    await last.getByRole("button", { name: "Apagar de vez" }).click();
    await expect.poll(() => state.client.session()).toBeNull();
    await expect.element(screen).toBeVisible();
  });
});
