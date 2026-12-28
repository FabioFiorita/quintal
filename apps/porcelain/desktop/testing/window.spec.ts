import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { DesktopBridge, LocalDaemon } from "@porcelain/contracts";
import { projectSchema, topicSchema } from "@porcelain/contracts";
import { startDaemon } from "@porcelain/daemon/start";
import { temporaryFolder, testRepository } from "@porcelain/daemon/testing";
import type { Page } from "playwright";
import { expect, inject, onTestFinished, test } from "vitest";
import { handOverLink, launchDesktop } from "./launch.ts";

type DesktopWindow = typeof globalThis & { porcelainDesktop: DesktopBridge };

async function studio() {
  const { url, token, stop } = await startDaemon(
    { host: "127.0.0.1", port: "0", dataDir: temporaryFolder() },
    { machine: { name: "Studio", home: temporaryFolder() } },
  );
  onTestFinished(stop);
  const send = async (path: string, method: string, body: unknown) => {
    const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
    const response = await fetch(url + path, { method, headers, body: JSON.stringify(body) });
    return response.json();
  };
  const project = { name: "Harbor", repoPath: testRepository().root };
  const { id: projectId } = projectSchema.parse(await send("/api/projects", "POST", project));
  const topic = { projectId, slug: "seats", title: "Hold a seat", baseRef: "main" };
  const { id: topicId } = topicSchema.parse(await send("/api/topics", "POST", topic));
  const page = { html: "<h1>Seats</h1>" };
  await send(`/api/topics/${topicId}/explainer/explainer`, "PUT", page);
  return { url, token, topicId };
}

async function openApp(profile = temporaryFolder()) {
  const mode = inject("electronSandboxMode");
  const desktop = await launchDesktop(inject("desktopApp"), mode, { profile });
  onTestFinished(() => desktop.close());
  const page = await desktop.firstWindow();
  page.setDefaultTimeout(10_000);
  await page.locator("h1, nav").first().waitFor();
  return { desktop, page, profile };
}

const go = (page: Page, path: string) => page.goto(`porcelain-v2://app${path}`);
const run = (page: Page, mode: "off" | "open"): Promise<LocalDaemon> =>
  page.evaluate(
    (next) => (window as unknown as DesktopWindow).porcelainDesktop.runLocalDaemon(next),
    mode,
  );

test("connects to a machine without its token ever reaching the page", async () => {
  const remote = await studio();
  const { page, profile } = await openApp();
  await go(page, `/topics/${remote.topicId}/explainer`);
  const token = page.getByRole("textbox", { name: "Link or token" });
  await token.fill("not-the-token");
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByRole("textbox", { name: "Address of the machine" }).fill(remote.url);
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByText("The machine didn't accept this token.").waitFor();
  expect(await token.inputValue()).toBe("");
  await token.fill(`${remote.url}/#token=${remote.token}`);
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByRole("heading", { level: 1, name: "Hold a seat" }).waitFor();
  const frame = page.frameLocator("iframe");
  await frame.getByRole("heading", { name: "Seats" }).waitFor();

  const seen = await page.evaluate(async () => {
    const { porcelainDesktop, localStorage, sessionStorage } = window as unknown as DesktopWindow;
    const kept = [porcelainDesktop.windowKey(), porcelainDesktop.connection()];
    const answer = await fetch("/api/projects");
    return {
      all: JSON.stringify([await Promise.all(kept), localStorage, sessionStorage]),
      withoutKey: answer.status,
      node: "process" in globalThis || "require" in globalThis,
    };
  });
  expect(seen.all).not.toContain(remote.token);
  expect(seen).toMatchObject({ withoutKey: 401, node: false });
  expect(readFileSync(join(profile, "settings.json"), "utf8")).not.toContain(remote.token);
  expect(existsSync(join(profile, "machine"))).toBe(false);
});

test("stays inside the app, frames only the machine's pages and hands links to the system", async () => {
  const remote = await studio();
  const { desktop, page, profile } = await openApp();
  await page.evaluate(
    (machine) => (window as unknown as DesktopWindow).porcelainDesktop.connect(machine),
    { address: remote.url, token: remote.token },
  );
  const response = await go(page, `/topics/${remote.topicId}/explainer`);
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-src porcelain-v2://app/api/tickets/;",
  );
  await page.evaluate(() => {
    window.open("https://outside.invalid/new");
    location.assign("https://outside.invalid/here");
  });
  await page.evaluate(() => location.assign("/api/projects"));
  const blocked = page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener("securitypolicyviolation", (event) =>
          resolve(event.effectiveDirective),
        );
        const frame = document.createElement("iframe");
        frame.src = "/settings";
        document.body.append(frame);
      }),
  );
  expect(await blocked).toBe("frame-src");
  expect(page.url()).toBe(`porcelain-v2://app/topics/${remote.topicId}/explainer`);
  expect(desktop.windows()).toHaveLength(1);
  await expect
    .poll(() => readFileSync(join(profile, "opened-in-browser.txt"), "utf8"))
    .toBe("https://outside.invalid/new\nhttps://outside.invalid/here\n");

  await handOverLink(inject("desktopApp"), {
    profile,
    link: `porcelain-v2://topics/${remote.topicId}/claims`,
  });
  await expect.poll(() => page.url()).toBe(`porcelain-v2://app/topics/${remote.topicId}/claims`);
});

test("runs this computer's daemon only while the app is open", async () => {
  const { desktop, page, profile } = await openApp();
  await go(page, "/settings");
  const status = page.getByRole("region", { name: "This computer" }).getByRole("status");
  await status.getByText("Not running").waitFor();
  expect(existsSync(join(profile, "daemon"))).toBe(false);

  await page.getByRole("radio", { name: /^While the app is open/ }).click();
  await status.getByText("Running").waitFor();
  await page.getByRole("button", { name: "Review the code on this computer" }).click();
  await page.getByRole("link", { name: "Choose a repository" }).first().waitFor();
  const { address } = await run(page, "open");
  const answers = () =>
    fetch(`${address}/api/health`).then(
      ({ status: code }) => code,
      () => "stopped",
    );
  expect(await answers()).toBe(200);
  await desktop.close();
  expect(await answers()).toBe("stopped");

  const again = await openApp(profile);
  await go(again.page, "/settings");
  await again.page.getByRole("radio", { name: /^Off/ }).click();
  await again.page.getByRole("link", { name: "Back" }).waitFor();
  expect(await run(again.page, "off")).toEqual({ mode: "off", state: "stopped", address: null });
});
