import { afterEach, beforeEach, expect, inject, test } from "vitest";
import type { ElectronApplication, Page } from "playwright";
import { refuseInMemoryClient } from "../scripts/build.ts";
import { launchDesktop } from "./launch.ts";

let desktop: ElectronApplication;
let page: Page;

beforeEach(async () => {
  desktop = await launchDesktop(inject("desktopApp"), inject("electronSandboxMode"), {
    args: ["--lang=en-US"],
  });
  page = await desktop.firstWindow();
});

afterEach(() => desktop.close());

const heading = () => page.getByRole("heading", { level: 1 });

test("opens the lists in a Tastik window and makes a list there", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  expect(await page.title()).toBe("Tastik");
  await page.getByRole("textbox", { name: "List name" }).fill("Groceries");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect.poll(() => heading().textContent()).toBe("Groceries");
  expect(page.url()).toMatch(/^tastik:\/\/app\/lists\/[\w-]+$/);
});

test("reopens any screen's address", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.goto("tastik://app/nowhere");
  await expect.poll(() => heading().textContent()).toBe("There's nothing here.");
});

test("keeps the window inside the app", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.evaluate(() => location.assign("https://outside.invalid/"));
  await page.evaluate(() => window.open("https://outside.invalid/"));
  expect(page.url()).toBe("tastik://app/");
  expect(desktop.windows()).toHaveLength(1);
  expect(await page.evaluate("window.__tastik.errors()")).toEqual([]);
});

test("lets the app keep a sign-in token through the desktop bridge only", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  const kept = await page.evaluate(async () => {
    const bridge = (
      window as {
        tastikDesktop?: {
          session: { get(): Promise<string | null>; set(token: string | null): Promise<void> };
        };
      }
    ).tastikDesktop;
    await bridge?.session.set("token-1");
    const token = await bridge?.session.get();
    await bridge?.session.set(null);
    return { token, process: "process" in globalThis, after: await bridge?.session.get() };
  });
  expect(kept).toEqual({ token: "token-1", process: false, after: null });
});

test("packaging refuses a renderer that keeps lists in memory", async () => {
  await expect(refuseInMemoryClient(inject("desktopApp"))).rejects.toThrow("keeps lists in memory");
});
