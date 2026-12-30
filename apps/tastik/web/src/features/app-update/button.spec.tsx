import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";
import { desktopUpdates } from "./testing.ts";

const lists = [{ name: "Packing", kind: "simple" as const }];
const account = () => page.getByRole("button", { name: /^Your account/ });
const restart = () => page.getByRole("button", { name: /^Restart to update/ });

describe("the sidebar's restart-to-update button", () => {
  const { open } = useTestApp(1280);

  test("appears once the update is downloaded, restarts on a click, then spins", async () => {
    const updates = desktopUpdates({ status: "downloading", version: "5.0.1" });
    await open("/", { lists, desktop: true, appUpdates: updates.bridge });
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

  test("checks for an update when the workspace opens", async () => {
    const updates = desktopUpdates({ status: "idle" });
    await open("/", { lists, desktop: true, appUpdates: updates.bridge });
    await expect.poll(() => updates.calls.checks).toBe(1);
  });
});
