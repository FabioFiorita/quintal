import { readFile } from "node:fs/promises";
import { join } from "node:path";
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
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1100, height: 760 });
});

afterEach(() => desktop.close());

const heading = () => page.getByRole("heading", { level: 1 });

const openedInBrowser = () =>
  readFile(join(profile, "opened-in-browser.txt"), "utf8").then(
    (text) => text.split("\n").filter(Boolean),
    () => [],
  );

async function newList(name: string) {
  await page.getByRole("button", { name: "New list" }).first().click();
  await page.getByRole("button", { name: "Name it" }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect.poll(() => heading().textContent()).toBe(name);
}

test("opens the lists in a Tastik window and makes a list there", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  expect(await page.title()).toBe("Tastik");
  await newList("Groceries");
  expect(page.url()).toMatch(/^tastik:\/\/app\/lists\/[\w-]+$/);
});

test("reopens any screen's address", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.goto("tastik://app/nowhere");
  await expect.poll(() => heading().textContent()).toBe("There's nothing here.");
});

test("keeps the window inside the app and hands web and email links to the system", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.getByRole("button", { name: /^Your account:/ }).click();
  await page.getByRole("menuitem", { name: "Account" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Privacy" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Support" })
    .click({ noWaitAfter: true });
  await page.evaluate(() => location.assign("https://outside.invalid/"));
  await page.evaluate(() => window.open("https://outside.invalid/"));
  expect(page.url()).toBe("tastik://app/");
  expect(desktop.windows()).toHaveLength(1);
  await expect
    .poll(() => openedInBrowser())
    .toEqual([
      "https://tastik.fabiofiorita.com/privacy",
      "mailto:support@tastik.fabiofiorita.com",
      "https://outside.invalid/",
    ]);
  expect(await page.evaluate("window.__tastik.errors()")).toEqual([]);
});

test("opens a list from a tastik link while the app is running", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await newList("Groceries");
  const id = page.url().split("/").at(-1);
  await newList("Packing");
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

test("stops a new account from the first run on Check your email inside the window until it's confirmed", async () => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const choose = (role: "radio" | "checkbox", name: string) =>
    page.getByRole(role, { name, exact: true }).click();
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.getByRole("button", { name: /^Your account:/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect.poll(() => heading().textContent()).toBe("Every list in one place");
  await button("Get started").click();
  await choose("radio", "Counts and habits");
  await button("Continue").click();
  await choose("checkbox", "Glasses of water");
  await button("Continue").click();
  await choose("radio", "Friends or a small team");
  await button("Continue").click();
  await expect.poll(() => heading().textContent()).not.toBe("Who else will use it?");
  await button("Continue").click();
  await choose("radio", "Instagram");
  await button("Continue").click();
  await button("Continue").click();
  await button("Save my list").click();
  await expect.poll(() => heading().textContent()).toBe("Save your list");
  await page.getByRole("textbox", { name: "Email" }).fill("ana@example.com");
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect.poll(() => heading().textContent()).toBe("Check your email");
  expect(page.url()).toMatch(/^tastik:\/\/app\/verify-email\b/);
  await page.evaluate('window.__tastikConfirmEmail("ana@example.com")');
  await page.getByRole("button", { name: "I've confirmed" }).click();
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  expect(desktop.windows()).toHaveLength(1);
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

test("ignores a sign-in link the app didn't start, and a build with no server offers no browser sign-in", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await handOverLink(inject("desktopApp"), {
    profile,
    link: `tastik://sign-in?code=${"c".repeat(43)}&state=${"s".repeat(43)}`,
  });
  await handOverLink(inject("desktopApp"), { profile, link: "tastik://lists/sign-in" });
  expect(page.url()).toBe("tastik://app/");
  expect(desktop.windows()).toHaveLength(1);
  const bridge = await page.evaluate(async () => {
    const desktop = (
      window as {
        tastikDesktop?: { signIn?: unknown; session: { get(): Promise<string | null> } };
      }
    ).tastikDesktop;
    return { signIn: desktop?.signIn ?? null, token: await desktop?.session.get() };
  });
  expect(bridge).toEqual({ signIn: null, token: null });
  expect(await openedInBrowser()).toEqual([]);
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

test("shows an attached image and saves an attached file with the same bytes", async () => {
  const image = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
  );
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await newList("Side project");
  await page.getByRole("textbox", { name: "New item" }).fill("Landing page");
  await page.getByRole("textbox", { name: "New item" }).press("Enter");
  await page.getByRole("button", { name: "Edit Landing page" }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "dot.png", mimeType: "image/png", buffer: image });
  await page.getByRole("button", { name: "Open dot.png" }).click();
  const shown = page.getByRole("dialog", { name: "dot.png" }).getByRole("img", { name: "dot.png" });
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

  const target = join(profile, "saved", "dot.png");
  await desktop.evaluate(({ session }, path) => {
    const pending = new Promise<string>((resolve) => {
      session.defaultSession.once("will-download", (_event, item) => {
        item.setSavePath(path);
        item.once("done", (_done, state) => resolve(state));
      });
    });
    Object.assign(globalThis, { pendingDownload: pending });
  }, target);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const state = await desktop.evaluate(
    () => (globalThis as { pendingDownload?: Promise<string> }).pendingDownload,
  );
  expect(state).toBe("completed");
  expect(await readFile(target)).toEqual(image);
  expect(page.url()).toMatch(/^tastik:\/\/app\/lists\//);
});

test("keeps the system title bar on Linux", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  expect(
    await page.evaluate(() => ({
      titleBar: (window as { tastikDesktop?: { titleBar?: string } }).tastikDesktop?.titleBar,
      inset: document.documentElement.classList.contains("titlebar-inset"),
    })),
  ).toEqual({ titleBar: "system", inset: false });
});

test("drags the Mac window by its top bars and leaves every control on them clickable", async () => {
  await expect.poll(() => heading().textContent()).toBe("Your lists");
  await page.evaluate(() => document.documentElement.classList.add("titlebar-inset"));
  const regions = () =>
    page.evaluate(() => {
      const region = (element: Element) => getComputedStyle(element).getPropertyValue("app-region");
      const strips = [
        ...document.querySelectorAll("header, [data-slot=sidebar-header], [aria-hidden]"),
      ].filter(
        (strip) =>
          region(strip) === "drag" &&
          (strip.parentElement === null || region(strip.parentElement) !== "drag"),
      );
      const controls = [
        ...strips.flatMap((strip) => [...strip.querySelectorAll("a, button, input")]),
        ...document.querySelectorAll(
          "[role=dialog], [role=menu], [data-slot$=-backdrop], [data-slot=tooltip-content]",
        ),
      ];
      const content = document.querySelectorAll("main a, main button, main input");
      return {
        strips: strips.map((strip) => strip.tagName.toLowerCase()),
        dragging: controls
          .filter((control) => region(control) !== "no-drag")
          .map((control) => control.outerHTML.slice(0, 80)),
        cutOut: [...content]
          .filter((control) => !control.closest("header") && region(control) !== "none")
          .map((control) => control.outerHTML.slice(0, 80)),
      };
    });
  expect(await regions()).toEqual({ strips: ["div", "header"], dragging: [], cutOut: [] });

  await page.getByRole("button", { name: "New list" }).first().click();
  await expect.poll(() => page.getByRole("dialog").count()).toBe(1);
  expect((await regions()).dragging).toEqual([]);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.getByRole("dialog").count()).toBe(0);
  await page.getByRole("button", { name: /^Your account:/ }).click();
  await expect.poll(() => page.getByRole("menu").count()).toBe(1);
  expect((await regions()).dragging).toEqual([]);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^Your account:/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect.poll(() => heading().textContent()).toBe("Every list in one place");
  expect(await regions()).toEqual({ strips: ["div", "header"], dragging: [], cutOut: [] });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect.poll(() => heading().textContent()).toBe("Sign in");
  expect(await regions()).toEqual({ strips: ["div", "header"], dragging: [], cutOut: [] });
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
