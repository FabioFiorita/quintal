import type { AppUpdateState, DesktopAppUpdates } from "@tastik/contracts/desktop";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

function desktopUpdates(first: AppUpdateState) {
  const listeners = new Set<(state: unknown) => void>();
  let state: unknown = first;
  const calls = { checks: 0, installs: 0 };
  const bridge: DesktopAppUpdates = {
    running: "5.0.0",
    read: async () => state,
    check: async () => {
      calls.checks += 1;
    },
    install: async () => {
      calls.installs += 1;
    },
    onState: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const send = (next: unknown) => {
    state = next;
    for (const listener of listeners) listener(next);
  };
  return { bridge, calls, send };
}

describe.each([1280, 360])("the app update row at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const row = () => page.getByRole("status");

  test("isn't there in a browser", async () => {
    open("/account");
    await expect.element(page.getByText("AI features")).toBeVisible();
    expect(page.getByText(/^Tastik \d/).query()).toBeNull();
  });

  test("checks when Account opens and says when Tastik is up to date", async () => {
    const updates = desktopUpdates({ status: "idle" });
    open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect.element(page.getByText("Tastik 5.0.0")).toBeVisible();
    await expect.element(row()).toHaveTextContent("Checking for updates…");
    await expect.poll(() => updates.calls.checks).toBe(1);
    updates.send({ status: "checking" });
    updates.send({ status: "current" });
    await expect.element(row()).toHaveTextContent("You have the latest version.");
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("shows the background download and offers an optional restart", async () => {
    const updates = desktopUpdates({ status: "downloading", version: "5.0.1" });
    open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect.element(row()).toHaveTextContent("Downloading version 5.0.1…");
    expect(page.getByRole("button", { name: "Restart now" }).query()).toBeNull();
    updates.send({ status: "ready", version: "5.0.1" });
    await expect
      .element(row())
      .toHaveTextContent("Version 5.0.1 is ready. It will install when you quit Tastik.");
    await page.getByRole("button", { name: "Restart now" }).click();
    expect(updates.calls.installs).toBe(1);
    updates.send({ status: "restarting", version: "5.0.1" });
    await expect.element(row()).toHaveTextContent("Restarting to finish the update…");
    expect(updates.calls.checks).toBe(0);
  });

  test("offers Try again after a failed check or download", async () => {
    const updates = desktopUpdates({ status: "failed", step: "check" });
    open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect.element(row()).toHaveTextContent("Tastik couldn't check for updates.");
    await page.getByRole("button", { name: "Try again" }).click();
    expect(updates.calls.checks).toBe(1);
    updates.send({ status: "failed", step: "download" });
    await expect.element(row()).toHaveTextContent("The update didn't download.");
    await page.getByRole("button", { name: "Try again" }).click();
    expect(updates.calls.checks).toBe(2);
  });

  test("tells people to move Tastik to Applications when the update won't install, and installs again", async () => {
    const updates = desktopUpdates({ status: "failed", step: "install" });
    open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect
      .element(row())
      .toHaveTextContent(
        "Tastik couldn't install the update. Move it to your Applications folder, open it again, then try again.",
      );
    await page.getByRole("button", { name: "Try again" }).click();
    expect(updates.calls.installs).toBe(0);
    expect(updates.calls.checks).toBe(1);
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("says updates are unavailable in a build without them, and doesn't check", async () => {
    const updates = desktopUpdates({ status: "unavailable" });
    open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect.element(row()).toHaveTextContent("Updates aren't available in this version.");
    expect(page.getByRole("button", { name: "Try again" }).query()).toBeNull();
    expect(updates.calls.checks).toBe(0);
  });

  test("ignores a state the bridge sends that it doesn't recognise", async () => {
    const updates = desktopUpdates({ status: "current" });
    open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect.element(row()).toHaveTextContent("You have the latest version.");
    updates.send({ status: "ready" });
    updates.send({ status: "explode" });
    await expect.element(row()).toHaveTextContent("You have the latest version.");
  });

  test("speaks Brazilian Portuguese", async () => {
    const updates = desktopUpdates({ status: "ready", version: "5.0.1" });
    open("/account", { locale: "pt-BR", desktop: true, appUpdates: updates.bridge });
    await expect
      .element(row())
      .toHaveTextContent("A versão 5.0.1 está pronta. Ela será instalada ao sair do Tastik.");
    await expect.element(page.getByRole("button", { name: "Reiniciar agora" })).toBeVisible();
    updates.send({ status: "failed", step: "download" });
    await expect.element(row()).toHaveTextContent("A atualização não foi baixada.");
    await expect.element(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    updates.send({ status: "failed", step: "install" });
    await expect
      .element(row())
      .toHaveTextContent(
        "O Tastik não conseguiu instalar a atualização. Mova-o para a pasta Aplicativos, abra de novo e tente outra vez.",
      );
  });
});
