import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { temporaryFolder } from "@porcelain/daemon/testing";
import { startWorld } from "@porcelain/web/testing/world";
import type { Page } from "playwright";
import { beforeAll, expect, inject, onTestFinished, test } from "vitest";
import { localSite } from "../../../../tooling/verify/local-sites.ts";
import { handOverLink, launchDesktop } from "./launch.ts";

let world: Awaited<ReturnType<typeof startWorld>>;
beforeAll(async () => {
  const app = inject("desktopApp");
  world = await startWorld({ folder: join(app, "../world"), pages: join(app, "../pages") });
  return () => world.stop();
}, 90_000);

async function openApp(profile: string, env: Record<string, string> = {}) {
  const desktop = await launchDesktop(inject("desktopApp"), inject("electronSandboxMode"), {
    profile,
    env: { PORCELAIN_ACCOUNT_URL: world.url, ...env },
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

test("signs in once, stays inside the app and hands other links to the system", async () => {
  const profile = temporaryFolder();
  const first = await openApp(profile);
  await signIn(first.page);
  await first.desktop.close();
  const { desktop, page } = await openApp(profile);
  await page.getByRole("link", { name: "Keep the seat while a payment retries" }).click();
  await page.waitForURL("**/review*");
  const { pathname } = new URL(page.url());
  await page.goto(`${world.url}${pathname}?briefing=open&proof=open`);
  await page.frameLocator("iframe").getByRole("heading").first().waitFor();
  const reaches = page.frames().map((frame) => frame.evaluate(() => "porcelainDesktop" in window));
  expect(await Promise.all(reaches)).toEqual([true, false]);
  expect(await page.evaluate(() => "process" in globalThis || "require" in globalThis)).toBe(false);

  await page.evaluate(() => {
    window.open("https://outside.invalid/new");
    location.assign("https://outside.invalid/here");
  });
  await page.evaluate(() => location.assign("/api/projects"));
  await expect
    .poll(() => readFileSync(join(profile, "opened-in-browser.txt"), "utf8"))
    .toBe("https://outside.invalid/new\nhttps://outside.invalid/here\n");
  expect(new URL(page.url()).pathname).toBe(pathname);
  expect(desktop.windows()).toHaveLength(1);

  const link = `porcelain-v2:/${pathname.replace("/review", "/explainer")}`;
  await handOverLink(inject("desktopApp"), { profile, link });
  await page.waitForURL(({ search }) => !search.includes("proof=open"));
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
  await page.goto(`${world.url}/account?section=computers`);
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
  await page.goto(`${world.url}/account?section=computers`);
  await here.getByText(world.person.email).waitFor();
  await desktop.close();
  expect(await answers()).toBe("stopped");
});

test("says when Porcelain isn't answering, and comes back with one press", async () => {
  const site = await localSite();
  onTestFinished(site.stop);
  let status = 503;
  const headers = { "content-type": "text/html" };
  site.answer(async () => new Response("<h1>Your reviews</h1>", { status, headers }));
  const { page } = await openApp(temporaryFolder(), { PORCELAIN_ACCOUNT_URL: site.origin });
  await page.getByRole("heading", { name: "Porcelain isn't answering" }).waitFor();
  status = 200;
  await page.getByRole("link", { name: "Try again" }).click();
  await page.getByRole("heading", { name: "Your reviews" }).waitFor();
});
