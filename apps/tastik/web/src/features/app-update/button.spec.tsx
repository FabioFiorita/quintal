import type { AppUpdateState } from "@tastik/contracts/desktop";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";
import { desktopUpdates } from "./testing.ts";

const lists = [{ name: "Packing", kind: "simple" as const }];
const account = () => page.getByRole("button", { name: /^Your account/ });
const restart = () => page.getByRole("button", { name: /^Restart to update/ });

describe("the sidebar's restart-to-update button", () => {
  const { open } = useTestApp(1280);

  test("isn't there in a browser", async () => {
    open("/", { lists });
    await expect.element(account()).toBeVisible();
    expect(restart().query()).toBeNull();
  });

  test.each<AppUpdateState>([
    { status: "idle" },
    { status: "checking" },
    { status: "current" },
    { status: "unavailable" },
    { status: "downloading", version: "5.0.1" },
    { status: "failed", step: "download" },
  ])("stays hidden while the update is $status", async (state) => {
    const updates = desktopUpdates(state);
    open("/", { lists, desktop: true, appUpdates: updates.bridge });
    await expect.element(account()).toBeVisible();
    expect(restart().query()).toBeNull();
  });

  test("appears once the update is downloaded, restarts on a click, then spins", async () => {
    const updates = desktopUpdates({ status: "downloading", version: "5.0.1" });
    open("/", { lists, desktop: true, appUpdates: updates.bridge });
    await expect.element(account()).toBeVisible();
    expect(restart().query()).toBeNull();
    updates.send({ status: "ready", version: "5.0.1" });
    await restart().hover();
    await expect
      .element(page.getByRole("tooltip"))
      .toHaveTextContent("Restart to update to version 5.0.1");
    await restart().click();
    expect(updates.calls.installs).toBe(1);
    updates.send({ status: "restarting", version: "5.0.1" });
    const restarting = page.getByRole("button", { name: "Restarting to finish the update…" });
    await expect.element(restarting).toBeDisabled();
    await expect.element(restarting).toHaveAttribute("aria-busy", "true");
  });

  test("goes away when Tastik is up to date again", async () => {
    const updates = desktopUpdates({ status: "ready", version: "5.0.1" });
    open("/", { lists, desktop: true, appUpdates: updates.bridge });
    await expect.element(restart()).toBeVisible();
    updates.send({ status: "current" });
    await expect.element(restart()).not.toBeInTheDocument();
  });

  test("says it in Portuguese", async () => {
    const updates = desktopUpdates({ status: "ready", version: "5.0.1" });
    open("/", { locale: "pt-BR", lists, desktop: true, appUpdates: updates.bridge });
    await expect
      .element(page.getByRole("button", { name: "Reiniciar para atualizar para a versão 5.0.1" }))
      .toBeVisible();
  });

  test("checks for an update when the workspace opens", async () => {
    const updates = desktopUpdates({ status: "idle" });
    open("/", { lists, desktop: true, appUpdates: updates.bridge });
    await expect.poll(() => updates.calls.checks).toBe(1);
  });
});
