import { exec } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { machineStatusSchema } from "@porcelain/contracts";
import { temporaryFolder } from "@porcelain/daemon/testing";
import { startWorld } from "@porcelain/web/testing/world";
import type { Page } from "playwright";
import { beforeAll, expect, inject, onTestFinished, test } from "vitest";
import { appFor, writeSettings } from "../../../../tooling/release/desktop-build.ts";
import { porcelainDesktop } from "../project.ts";
import { handOverLink, launchDesktop } from "./launch.ts";

let world: Awaited<ReturnType<typeof startWorld>>;
beforeAll(async () => {
  const app = inject("desktopApp");
  world = await startWorld({ folder: join(app, "../world"), pages: join(app, "renderer") });
  const { name, scheme } = appFor(porcelainDesktop, "production");
  await writeSettings(app, { name, scheme, server: world.url, updates: null });
  return () => world.stop();
}, 90_000);

async function openApp(profile: string, env: Record<string, string> = {}) {
  const desktop = await launchDesktop(inject("desktopApp"), inject("electronSandboxMode"), {
    profile,
    env,
  });
  onTestFinished(() => desktop.close());
  const page = await desktop.firstWindow();
  page.setDefaultTimeout(10_000);
  await page.locator("h1, nav").first().waitFor();
  return { desktop, page };
}

async function signIn(page: Page) {
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(world.person.email);
  await page.getByLabel("Password", { exact: true }).fill(world.person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("navigation", { name: "Reviews" }).waitFor();
}

const openPath = (page: Page, path: string) => page.evaluate((next) => location.assign(next), path);

test("signs in, reads a review and its explainer, and opens the app's links and the web's", async () => {
  const profile = temporaryFolder();
  const { desktop, page } = await openApp(profile);
  await signIn(page);
  await page.getByRole("link", { name: "Keep the seat while a payment retries" }).click();
  await page.waitForURL("**/review*");
  const { pathname } = new URL(page.url());
  await openPath(page, `${pathname}?briefing=open&proof=open`);
  await page.frameLocator("iframe").getByRole("heading").first().waitFor();
  const reaches = page.frames().map((frame) => frame.evaluate(() => "desktopApp" in window));
  expect(await Promise.all(reaches)).toEqual([true, false]);
  expect(await page.evaluate(() => "process" in globalThis || "require" in globalThis)).toBe(false);

  const link = `porcelain:/${pathname.replace("/review", "/explainer")}`;
  await handOverLink(inject("desktopApp"), { profile, link });
  await page.waitForURL(({ search }) => !search.includes("proof=open"));

  const webpageURL = `${world.url}/app${pathname}?briefing=open`;
  await desktop.evaluate(
    ({ app }, details) =>
      app.emit("continue-activity", { preventDefault() {} }, "browsing", {}, details),
    { webpageURL },
  );
  await page.waitForURL(`**${pathname}?briefing=open`);
});

function shellWithCloudflared() {
  const folder = temporaryFolder();
  const programs = join(folder, "programs");
  mkdirSync(programs);
  const executable = { mode: 0o755 };
  writeFileSync(
    join(programs, "cloudflared"),
    "#!/bin/sh\n[ $1 = tunnel ] && exec sleep 60\nexit 0\n",
    executable,
  );
  const shell = join(folder, "shell");
  writeFileSync(shell, `#!/bin/sh\necho "PATH=${programs}:$PATH"\n`, executable);
  return shell;
}

test("runs this computer's daemon only while the app is open, and links it", async () => {
  const profile = temporaryFolder();
  const { desktop, page } = await openApp(profile, { SHELL: shellWithCloudflared() });
  await signIn(page);
  await openPath(page, "/account?section=computers");
  const here = page.getByRole("region", { name: "This computer" });
  await here.getByRole("status").getByText("Not running").waitFor();
  expect(existsSync(join(profile, "daemon"))).toBe(false);

  await here.getByRole("radio", { name: /^While the app is open/ }).click();
  await here.getByRole("status").getByText("Running", { exact: true }).waitFor();
  const address = readFileSync(join(profile, "daemon/daemon.url"), "utf8").trim();
  const answers = () =>
    fetch(`${address}/api/health`).then(
      ({ status }) => status,
      () => "stopped",
    );
  expect(await answers()).toBe(200);
  await here.getByRole("button", { name: "Link this computer" }).click();
  await page.waitForURL("**/link/*");
  await page.getByRole("button", { name: "Link this computer" }).click();
  await openPath(page, "/account?section=computers");
  await here.getByText(world.person.email).waitFor();
  const token = readFileSync(join(profile, "daemon/daemon.token"), "utf8").trim();
  const machine = await fetch(`${address}/api/machine`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const { command } = machineStatusSchema.parse(await machine.json());
  const { stdout } = await promisify(exec)(`${command} account`);
  expect(stdout).toContain(world.person.email);
  await desktop.close();
  expect(await answers()).toBe("stopped");
});
