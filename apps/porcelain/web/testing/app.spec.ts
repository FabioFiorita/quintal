import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser } from "playwright";
import { build } from "vite";
import { afterAll, beforeAll, expect, onTestFinished, test } from "vitest";
import { linkCommand } from "../src/features/pairing/link-command.ts";
import { startingPoints } from "./starting-points.ts";
import { startWorld } from "./world.ts";

const folder = mkdtempSync(join(tmpdir(), "porcelain-web-"));
let browser: Browser;
type World = Awaited<ReturnType<typeof startWorld>>;
let world: World;
let fresh: World;

beforeAll(async () => {
  const outDir = join(folder, "web");
  await build({
    root: fileURLToPath(new URL("..", import.meta.url)),
    logLevel: "error",
    build: { outDir, emptyOutDir: true, reportCompressedSize: false },
  });
  process.env.PORCELAIN_WEB_DIR = outDir;
  [browser, world, fresh] = await Promise.all([
    chromium.launch(),
    startWorld({ folder: join(folder, "world"), port: "0" }),
    startWorld({ folder: join(folder, "fresh"), port: "0", fresh: true }),
  ]);
});

afterAll(async () => {
  await browser.close();
  world.stop();
  fresh.stop();
  rmSync(folder, { recursive: true, force: true });
});

async function openPage(path: string, { url } = world) {
  const context = await browser.newContext({
    baseURL: url,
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
  await page.getByRole("main").waitFor();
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
  expect(heights).toEqual([21]);
});

test("a project says Synced until its copies are gone from the cloud, and can try again", async () => {
  const { page } = await openPage("/start/synced");
  const project = "**/api/projects/*";
  const { promise: deleting, resolve: fail } = Promise.withResolvers<void>();
  await page.route(project, async (route) => {
    await deleting;
    await route.fulfill({ status: 503, json: { error: "cloud_unavailable" } });
  });
  const badge = page.getByRole("banner").getByRole("button", { name: "Paper Maps: Synced" });
  await badge.click();
  await page.getByRole("radio", { name: /^Local only/ }).click();
  await page.getByRole("radio", { name: /^Local only/, disabled: true }).waitFor();
  await page.getByRole("button", { name: "Close" }).click();
  await badge.click();
  await page.getByRole("radio", { name: /^Synced/, checked: true, disabled: true }).waitFor();
  fail();
  await page.getByText("This project is still synced.").waitFor();
  expect(await page.getByRole("radio", { name: /^Synced/ }).isChecked()).toBe(true);
  await page.unroute(project);
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("radio", { name: /^Local only/, checked: true }).waitFor();
  expect(await page.getByText("This project is still synced.").count()).toBe(0);
});

test("a first visit goes from the sample's false claim to an answer about real code", async () => {
  const { page, problems } = await openPage("/", fresh);
  await page.getByText("One of these claims is wrong").waitFor();
  await page.getByText("saves the refund after the bank has paid").waitFor();
  await page.getByRole("button", { name: "Check it" }).click();
  await page.getByText("so the bank pays twice").waitFor();
  await page.getByRole("button", { name: "Reject" }).click();
  await page.getByRole("button", { name: "Reject claim" }).click();
  await page.getByRole("link", { name: "Choose a repository" }).click();

  await page.getByLabel("Link or token").fill(`${fresh.url}/#token=${fresh.token}`);
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByRole("button", { name: /tide-tables/ }).click();
  await page.getByLabel("Name").fill("Tide Tables");
  await page.getByRole("button", { name: "Add project" }).click();

  await page.getByRole("button", { name: "How does this project start up?" }).click();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByText("The tides come from the gauge in that harbor.").waitFor();
  await page.getByRole("button", { name: "Tide Tables: Local only" }).first().waitFor();
  expect(new URL(page.url()).pathname).toMatch(/^\/topics\/[\w-]+\/history$/);
  expect(problems.filter((problem) => !problem.includes("401"))).toEqual([]);

  await page.goto("/");
  await page.getByRole("heading", { name: "First look at Tide Tables" }).waitFor();
});

test("theme, language and where a project is kept stay after a reload", async () => {
  const { page } = await openPage("/start/settings");
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
  expect(await isDark()).toBe(false);
  await page.getByRole("radio", { name: "Dark" }).click();
  await page
    .getByRole("group", { name: "Where Tide Tables is kept" })
    .getByRole("button", { name: "Synced" })
    .click();
  await page
    .getByRole("group", { name: "Where Tide Tables is kept" })
    .getByRole("button", { name: "Synced", pressed: true })
    .waitFor();
  await page.getByRole("button", { name: "Português (Brasil)" }).click();
  await page.getByRole("heading", { name: "Ajustes" }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Ajustes" }).waitFor();
  expect(await isDark()).toBe(true);
  expect(await page.locator("html").getAttribute("lang")).toBe("pt-BR");
  await page
    .getByRole("group", { name: "Onde Tide Tables fica" })
    .getByRole("button", { name: "Sincronizado", pressed: true })
    .waitFor();
});

test("the count covers the files on screen, and supporting files wait until they are shown", async () => {
  const { page } = await openPage("/start/changes");
  await page.getByText("4 files left to review").waitFor();
  await page.keyboard.press("r");
  await page.getByText("3 files left to review").waitFor();
  await page.getByRole("button", { name: /^hold\.ts/ }).waitFor();
  await page.getByRole("checkbox", { name: "All reviewed: Nobody is charged twice" }).click();
  await page.getByText("2 files left to review").waitFor();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await page.getByText("1 file left to review").waitFor();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await page.getByText("Every file shown is reviewed").first().waitFor();
  await page.reload();
  await page.getByText("4 of 4 reviewed").waitFor();
  await page.getByText("2 supporting files hidden").waitFor();
  const guard = page.getByRole("button", { name: /^checkout\.test\.ts/ });
  expect(await guard.count()).toBe(0);
  await page.getByRole("searchbox").fill("test");
  await guard.waitFor();
  await page.getByRole("searchbox").fill("");
  await guard.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await page.getByText("4 of 6 reviewed").waitFor();
  await guard.waitFor();
});

test("grouping by change folds what repeats, and one tick reviews the whole group", async () => {
  const { page } = await openPage("/start/not_grouped");
  await page.getByRole("button", { name: "Group changes" }).click();
  await page.getByRole("region", { name: "Keep the seat while a payment retries" }).waitFor();
  await page.goto("/start/by_change");
  const desks = page.getByRole("region", { name: "Extract the rate limit" });
  const desk = desks.getByRole("button", { name: "list-crew.ts" });
  const fold = desks.getByRole("button", { name: "14 more with a similar edit" });
  await fold.click();
  await desk.waitFor();
  await fold.click();
  await desk.waitFor({ state: "detached" });
  await desks.getByRole("checkbox", { name: "All reviewed" }).click();
  await page.getByText("2 files left to review").waitFor();
  const checks = page.getByRole("region", { name: "Run the tests on every push" });
  expect(await checks.count()).toBe(0);
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await checks.getByRole("button", { name: /^check\.yml/ }).waitFor();
  await page.getByText("6 files left to review").waitFor();
});

test("the sidebar puts what needs review first, and keeps what somebody folds", async () => {
  const { page } = await openPage("/start/explainer");
  const waiting = page.getByRole("region", { name: "To review" }).getByRole("link");
  await waiting.first().waitFor();
  expect(await waiting.allInnerTexts()).toEqual([
    expect.stringContaining("Keep the seat while a payment retries"),
    expect.stringContaining("A scale bar on every page"),
  ]);
  const project = page
    .getByRole("button", { name: "Harbor Tickets", exact: false })
    .and(page.locator("[aria-expanded]"));
  await project.click();
  const settled = page.getByRole("link", { name: "Find a ferry without reading every departure" });
  await settled.waitFor();
  await page.reload();
  await settled.waitFor();

  await page.keyboard.press("ControlOrMeta+b");
  await page.getByRole("button", { name: "Show topics" }).waitFor();
  await page.reload();
  await page.getByRole("button", { name: "Show topics" }).waitFor();
});

test("search finds a topic and opens it from the keyboard", async () => {
  const { page } = await openPage("/start/explainer");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("legend");
  await page.getByRole("option", { name: "A legend that explains every symbol" }).waitFor();
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "A legend that explains every symbol" }).waitFor();
});

test("the command that prints the link copies with one press", async () => {
  const { page, context } = await openPage("/start/pairing");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy" }).click();
  await page.getByRole("button", { name: "Copied" }).waitFor();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(linkCommand);
});
