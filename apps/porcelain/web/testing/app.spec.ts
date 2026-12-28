import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser } from "playwright";
import { build } from "vite";
import { afterAll, beforeAll, expect, onTestFinished, test } from "vitest";
import { startingPoints } from "./starting-points.ts";
import { startWorld } from "./world.ts";

const folder = mkdtempSync(join(tmpdir(), "porcelain-web-"));
let browser: Browser;
let world: Awaited<ReturnType<typeof startWorld>>;

beforeAll(async () => {
  const outDir = join(folder, "web");
  await build({
    root: fileURLToPath(new URL("..", import.meta.url)),
    logLevel: "error",
    build: { outDir, emptyOutDir: true, reportCompressedSize: false },
  });
  process.env.PORCELAIN_WEB_DIR = outDir;
  [browser, world] = await Promise.all([
    chromium.launch(),
    startWorld({ folder: join(folder, "world"), port: "0" }),
  ]);
});

afterAll(async () => {
  await browser.close();
  world.stop();
  rmSync(folder, { recursive: true, force: true });
});

async function openPage(path: string) {
  const context = await browser.newContext({
    baseURL: world.url,
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  });
  onTestFinished(() => context.close());
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await page.goto(path);
  await page.getByRole("heading", { level: 1 }).waitFor();
  return { page, context, problems };
}

const { pairing: _pairing, ...connected } = startingPoints;

test.for(Object.keys(connected))("%s opens without an error", async (name) => {
  const { page, problems } = await openPage(`/start/${name}`);
  await page.getByRole("complementary", { name: "Proof" }).waitFor();
  await page.waitForLoadState("load");
  expect(problems).toEqual([]);
});

test("a link's token becomes a cookie scripts can't read, and leaves the address", async () => {
  const { page, context } = await openPage("/start/pairing");
  await page.getByLabel("Link or token").fill("a-wrong-token");
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByText("didn't accept this token").waitFor();
  await page.goto(`/#token=${world.token}`);
  await page.reload();
  await page.getByRole("heading", { name: "Keep the seat while a payment retries" }).waitFor();
  expect(page.url()).not.toContain(world.token);
  const [cookie] = await context.cookies(`${world.url}/api/`);
  expect(cookie).toMatchObject({ httpOnly: true, path: "/api" });
  expect(cookie?.value).not.toContain(world.token);
  const kept = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(kept).not.toContain(world.token);
});

test("the explainer runs its script in a sandbox and opens the claim it names", async () => {
  const { page } = await openPage("/start/explainer");
  const explainer = page.frameLocator("iframe");
  await explainer.getByRole("slider").fill("5");
  await explainer.getByText("Seat 14A goes back on sale.").waitFor();
  expect(await page.locator("iframe").getAttribute("sandbox")).toBe("allow-scripts");
  const policy = (await page.request.get("/")).headers()["content-security-policy"];
  expect(policy).toContain("frame-src 'self'");
  await explainer.getByRole("button", { name: "See the doubt" }).click();
  await page
    .getByRole("complementary", { name: "Proof" })
    .getByText("Three attempts run without extending the hold again.")
    .waitFor();
});

test("a citation opens its lines, and checking brings the count to zero", async () => {
  const { page } = await openPage("/start/claims");
  await page.getByRole("button", { name: "hold.ts:12–16" }).first().click();
  await page.getByText("Only the order that holds the seat can keep it.").waitFor();
  await page.getByRole("button", { name: "Recheck 1 claim" }).click();
  await page.getByText("1 not checked").first().waitFor();
  await page.getByRole("button", { name: "A declined card isn't tried again" }).click();
  await page.keyboard.press("v");
  await page.getByText("Every claim is checked").waitFor();
});

test("both videos load through the ticket and move together", async () => {
  const { page } = await openPage("/start/videos");
  const videos = page.locator("video");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("video")].every(({ readyState }) => readyState >= 3),
  );
  await page.getByRole("slider", { name: "Position" }).fill("4");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("video")].every(({ currentTime }) => currentTime === 4),
  );
  const src = (await videos.first().getAttribute("src")) ?? "";
  expect(src).toContain("/api/tickets/");
  expect(src).not.toContain(world.token);
  const part = await page.request.get(src, { headers: { range: "bytes=0-99" } });
  expect(part.status()).toBe(206);
});

test("one video that fails leaves the other playing, and loads again on request", async () => {
  const { page } = await openPage("/start/changes");
  const broken = "**/evidence/slow-bank/media/before";
  await page.route(broken, (route) => route.abort());
  await page.goto("/start/videos");
  await page.getByText("This video didn't load.").waitFor();
  await page.getByRole("button", { name: "Play both" }).click();
  await page.waitForFunction(() => {
    const [left, ...rest] = document.querySelectorAll("video");
    return rest.length === 0 && left !== undefined && left.currentTime > 0.3;
  });
  await page.unroute(broken);
  await page.getByRole("button", { name: "Try again: Before" }).click();
  await page.waitForFunction(() => {
    const [before, after] = document.querySelectorAll("video");
    return before !== undefined && after !== undefined && before.currentTime > 0.3;
  });
});

test("an approval of earlier code waits to be given again before it can be sent", async () => {
  const { page } = await openPage("/start/stale");
  await page.getByText("1 approval is for earlier code.").waitFor();
  await page.getByText("1 decision to send").waitFor();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByText("2 decisions to send").waitFor();
  expect(await page.getByText("is for earlier code").count()).toBe(0);
});

test("a worktree on another branch is named, and its Git actions are off", async () => {
  const { page } = await openPage("/start/other_branch");
  await page.getByText("The worktree is on print-margins.").waitFor();
  await page.getByRole("button", { name: "Git", exact: true }).click();
  await page.getByText("The worktree is on another branch").waitFor();
  for (const name of ["Pull", "Commit", "Push", "Discard changes"]) {
    const item = page.getByRole("menuitem", { name });
    expect(await item.getAttribute("aria-disabled"), name).toBe("true");
  }
});

test("split code never wraps, and both sides scroll sideways together", async () => {
  const { page } = await openPage("/start/changes");
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.getByRole("button", { name: "Split" }).click();
  const halves = page.locator("[data-half]");
  await halves.first().evaluate((half) => (half.scrollLeft = 120));
  await page.waitForFunction(() =>
    [...document.querySelectorAll("[data-half]")].every(({ scrollLeft }) => scrollLeft === 120),
  );
  const heights = await page
    .locator("[data-half] [data-tone]")
    .evaluateAll((lines) => [...new Set(lines.map((line) => line.getBoundingClientRect().height))]);
  expect(heights).toEqual([22]);
});

test("a project that couldn't leave the cloud still says Synced, and can try again", async () => {
  const { page } = await openPage("/start/synced");
  const project = "**/api/projects/*";
  await page.route(project, (route) =>
    route.fulfill({ status: 503, json: { error: "cloud_unavailable" } }),
  );
  await page.getByRole("banner").getByRole("button", { name: "Paper Maps: Synced" }).click();
  await page.getByRole("radio", { name: /^Local only/ }).click();
  await page.getByText("This project is still synced.").waitFor();
  expect(await page.getByRole("radio", { name: /^Synced/ }).isChecked()).toBe(true);
  await page.unroute(project);
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("radio", { name: /^Local only/, checked: true }).waitFor();
  expect(await page.getByText("This project is still synced.").count()).toBe(0);
});
