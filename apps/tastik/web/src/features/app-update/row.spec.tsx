import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";
import { desktopUpdates } from "./testing.ts";

describe("the app update row", () => {
  const { open } = useTestApp(360);
  const row = () => page.getByRole("status");

  test("shows the background download and offers an optional restart", async () => {
    const updates = desktopUpdates({ status: "downloading", version: "5.0.1" });
    await open("/account", { desktop: true, appUpdates: updates.bridge });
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
    await open("/account", { desktop: true, appUpdates: updates.bridge });
    await expect.element(row()).toHaveTextContent("Tastik couldn't check for updates.");
    await page.getByRole("button", { name: "Try again" }).click();
    expect(updates.calls.checks).toBe(1);
    updates.send({ status: "failed", step: "download" });
    await expect.element(row()).toHaveTextContent("The update didn't download.");
    await page.getByRole("button", { name: "Try again" }).click();
    expect(updates.calls.checks).toBe(2);
  });
});
