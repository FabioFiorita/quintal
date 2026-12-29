import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { DesktopBridge, LocalDaemon } from "@porcelain/contracts";
import { person, startAway } from "@porcelain/server/testing/away";
import { projectSchema, topicSchema } from "@porcelain/contracts";
import { startDaemon, type Replacements } from "@porcelain/daemon/start";
import { webPage } from "@porcelain/daemon/web-page";
import { temporaryFolder, testRepository } from "@porcelain/daemon/testing";
import type { Page } from "playwright";
import { expect, inject, onTestFinished, test, vi } from "vitest";
import { handOverLink, launchDesktop } from "./launch.ts";

type LaunchOptions = Pick<NonNullable<Parameters<typeof launchDesktop>[2]>, "env" | "flags">;
type DesktopWindow = typeof globalThis & { porcelainDesktop: DesktopBridge };

async function studio(tunnels?: Replacements["tunnels"]) {
  const { url, token, stop } = await startDaemon(
    { host: "127.0.0.1", port: "0", dataDir: temporaryFolder() },
    { machine: { name: "Studio" }, ...(tunnels && { tunnels }) },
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

async function openApp(profile = temporaryFolder(), at: LaunchOptions = {}) {
  const mode = inject("electronSandboxMode");
  const desktop = await launchDesktop(inject("desktopApp"), mode, { profile, ...at });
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
  await go(page, `/topics/${remote.topicId}/review?briefing=open&proof=open`);
  await page.getByRole("button", { name: "Use a link or token" }).click();
  const token = page.getByRole("textbox", { name: "Link or token" });
  await token.fill("not-the-token");
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByRole("textbox", { name: "Address of the machine" }).fill(remote.url);
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByText("The machine didn't accept this token.").waitFor();
  expect(await token.inputValue()).toBe("");
  await token.fill(`${remote.url}/#token=${remote.token}`);
  await page.getByRole("button", { name: "Connect" }).click();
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
  const response = await go(page, `/topics/${remote.topicId}/review`);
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
  expect(page.url()).toBe(`porcelain-v2://app/topics/${remote.topicId}/review`);
  expect(desktop.windows()).toHaveLength(1);
  await expect
    .poll(() => readFileSync(join(profile, "opened-in-browser.txt"), "utf8"))
    .toBe("https://outside.invalid/new\nhttps://outside.invalid/here\n");

  await handOverLink(inject("desktopApp"), {
    profile,
    link: `porcelain-v2://topics/${remote.topicId}/files`,
  });
  await expect.poll(() => page.url()).toBe(`porcelain-v2://app/topics/${remote.topicId}/review`);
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
  await page.getByText("Nothing to review yet").first().waitFor();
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

async function awayStudio() {
  const app = inject("desktopApp");
  const away = await startAway({
    folder: temporaryFolder(),
    pages: (request) => webPage(request, join(app, "../account")),
  });
  onTestFinished(() => away.stop());
  vi.stubEnv("PORCELAIN_ACCOUNT_URL", away.origin);
  vi.stubEnv("PORCELAIN_WEB_DIR", join(app, "renderer"));
  onTestFinished(() => void vi.unstubAllEnvs());
  const { topicId, ...daemon } = await studio(away.tunnels);
  const at = { env: { PORCELAIN_ACCOUNT_URL: away.origin }, flags: away.chromiumArguments };
  return { away, at, topicId, computer: await away.link(daemon) };
}

test("signs in once, opens the only computer and comes back to it", async () => {
  const { away, at, topicId, computer } = await awayStudio();
  const { desktop, page, profile } = await openApp(undefined, at);
  const bridges = () => page.evaluate(() => "porcelainDesktop" in window);
  await go(page, `/topics/${topicId}/review`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(person.password);
  expect(page.url()).toContain(away.origin);
  expect(await bridges()).toBe(false);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${computer.address}/**`);
  await page.getByText("Hold a seat").first().waitFor();
  expect(await bridges()).toBe(false);
  await page.evaluate(() => {
    location.assign("https://porcelain-other.example.com/");
    window.open("https://outside.invalid/new");
  });
  await expect
    .poll(() => readFileSync(join(profile, "opened-in-browser.txt"), "utf8"))
    .toBe("https://outside.invalid/new\nhttps://porcelain-other.example.com/\n");
  expect(page.url()).toContain(computer.address);
  await desktop.close();

  const again = await openApp(profile, at);
  await again.page.waitForURL(`${computer.address}/**`);
  await again.page.getByText("Hold a seat").first().waitFor();

  await away.endVisits();
  await again.page.goto(`${computer.address}/topics/${topicId}/review?proof=open`);
  await again.page.frameLocator("iframe").getByRole("heading", { name: "Seats" }).waitFor();
  expect(again.page.url()).toContain(`${computer.address}/topics/${topicId}/review`);

  computer.turn("off");
  await again.page.reload();
  await again.page.getByRole("heading", { name: "Your machine isn't answering" }).waitFor();
  await again.page.getByRole("button", { name: "Try again" }).click();
  await again.page.getByRole("heading", { name: "Waiting for Studio" }).waitFor();
  computer.turn("on");
  await again.page.getByText("Hold a seat").first().waitFor();
});
