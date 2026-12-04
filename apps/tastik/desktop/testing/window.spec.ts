import { afterEach, beforeEach, expect, inject, test } from "vitest";
import type { ElectronApplication, Page } from "playwright";
import { refuseInMemoryClient } from "../scripts/build.ts";
import { launchDesktop, handOverLink, newProfile } from "./launch.ts";

let desktop: ElectronApplication;
let page: Page;
let profile: string;

beforeEach(async () => {
  profile = await newProfile();
  desktop = await launchDesktop(inject("desktopApp"), inject("electronSandboxMode"), {
    args: ["--lang=en-US"],
    profile,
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

test("opens a list from a tastik link while the app is running", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.getByRole("textbox", { name: "List name" }).fill("Groceries");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect.poll(() => heading().textContent()).toBe("Groceries");
  const id = page.url().split("/").at(-1);
  await page.getByRole("link", { name: "Tastik, your lists" }).click();
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await handOverLink(inject("desktopApp"), {
    profile,
    link: `tastik://lists/${id}`,
  });
  await expect.poll(() => heading().textContent()).toBe("Groceries");
  expect(page.url()).toBe(`tastik://app/lists/${id}`);
  expect(desktop.windows()).toHaveLength(1);
});

test("starts on the list a tastik link names, and ignores other links", async () => {
  const id = "0b5e4f7e-2b8f-4c38-9d1f-6f1f1d7f0c11";
  const linked = await launchDesktop(inject("desktopApp"), inject("electronSandboxMode"), {
    args: ["--lang=en-US"],
    link: `tastik://lists/${id}`,
  });
  const ignored = await launchDesktop(inject("desktopApp"), inject("electronSandboxMode"), {
    args: ["--lang=en-US"],
    link: "tastik://outside.invalid/lists",
  });
  try {
    expect((await linked.firstWindow()).url()).toBe(`tastik://app/lists/${id}`);
    expect((await ignored.firstWindow()).url()).toBe("tastik://app/");
  } finally {
    await Promise.all([linked.close(), ignored.close()]);
  }
});

test("lets the app copy text to the clipboard", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  const copied = await page.evaluate(() =>
    navigator.clipboard.writeText("Passport").then(
      () => "copied",
      (error: unknown) => String(error),
    ),
  );
  expect(copied).toBe("copied");
  expect(await desktop.evaluate(({ clipboard }) => clipboard.readText())).toBe("Passport");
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

test("keeps the tests away from the system keyring", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  const backend = await desktop.evaluate(async ({ safeStorage }) => {
    await safeStorage.isAsyncEncryptionAvailable();
    return safeStorage.getSelectedStorageBackend();
  });
  expect(backend).toBe("basic_text");
});

test("packaging refuses a renderer that keeps lists in memory", async () => {
  await expect(refuseInMemoryClient(inject("desktopApp"))).rejects.toThrow("keeps lists in memory");
});
