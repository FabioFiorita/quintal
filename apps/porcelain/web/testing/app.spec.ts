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

test("the briefing opens in the proof with its writer, and the list beside it stays", async () => {
  const { page } = await openPage("/start/doubt");
  const proof = page.getByRole("complementary", { name: "Proof" });
  const open = page.getByRole("button", { name: /^The seat is held/, expanded: true });
  await open.waitFor();
  await page.getByRole("button", { name: "Briefing" }).click();
  await proof.getByText("Written by the agent that built this").waitFor();
  await proof.getByText("Newer commits came after it").waitFor();
  expect(await open.count()).toBe(1);
  const explainer = page.frameLocator("iframe");
  await explainer.getByRole("slider").fill("5");
  await explainer.getByText("Seat 14A goes back on sale.").waitFor();
  expect(await page.locator("iframe").getAttribute("sandbox")).toBe("allow-scripts");
  const policy = (await page.request.get("/")).headers()["content-security-policy"];
  expect(policy).toContain("frame-src 'self'");
  await explainer.getByRole("button", { name: "See the doubt" }).click();
  await proof.getByText("Three attempts run without extending the hold again.").waitFor();
  await page.getByRole("button", { name: "Back to the briefing" }).click();
  await explainer.getByRole("slider").waitFor();
});

test("a link to a page of the old review opens what it named in Review", async () => {
  const { page } = await openPage("/start/review");
  const { pathname } = new URL(page.url());
  const old = { explainer: ["", /^Changes/], claims: ["?claim=seat-2", /^Claims/] } as const;
  for (const [name, [search, list]] of Object.entries(old)) {
    await page.goto(pathname.replace("review", name) + search);
    await page.getByRole("button", { name: list, pressed: true }).waitFor();
    await page.locator('[aria-current="page"]', { hasText: /^Review$/ }).waitFor();
  }
});

test("a topic opens on its first change, with marks that open the doubts and videos beside it", async () => {
  const { page } = await openPage("/start/review");
  const lists = page.getByRole("navigation", { name: "Parts of the review" });
  await lists.getByRole("button", { name: /^Changes/, pressed: true }).waitFor();
  const first = page.getByRole("region", { name: "Keep the seat while a payment retries" });
  expect((await first.boundingBox())?.y).toBeLessThan(280);
  expect(await page.getByText("The seat is held for the whole payment").count()).toBe(0);
  await first.getByRole("button", { name: "1 video" }).click();
  const proof = page.getByRole("complementary", { name: "Proof" });
  await proof.getByText("Paying while the bank is slow").waitFor();
  await first.getByRole("button", { name: "1 to look at again" }).waitFor({ state: "detached" });
});

test("each claim is listed once with doubts first, and evidence under its change", async () => {
  const { page } = await openPage("/start/review");
  await page.getByRole("button", { name: /^Claims 5/ }).click();
  const marks = await page
    .getByRole("list", { name: "Claims" })
    .getByRole("button")
    .allInnerTexts();
  expect(marks.map((text) => text.split("\n")[0])).toEqual([
    "The seat is held for the whole payment",
    "Each failure says what to do next",
    "A declined card isn't tried again",
    "A slow bank never costs somebody their seat",
    "Nobody is charged twice",
  ]);
  await page.getByRole("button", { name: "Evidence 3" }).click();
  const [change] = await page.getByRole("button", { name: "See the change" }).all();
  await page
    .getByRole("region", { name: "About the whole change" })
    .getByRole("button", { name: /^Checkout tests/ })
    .waitFor();
  await change?.click();
  await page.getByRole("button", { name: /^Changes/, pressed: true }).waitFor();

  await page.goto("/start/settled");
  await page.getByRole("button", { name: "Claims 2" }).waitFor();
  expect(await page.getByRole("button", { name: /^Evidence|^Briefing/ }).count()).toBe(0);
  await page.goto("/start/not_grouped");
  await page.getByRole("button", { name: "Group changes" }).waitFor();
  expect(await page.getByRole("navigation", { name: "Parts of the review" }).count()).toBe(0);
});

test("a phone keeps one row, whose menu switches lists and opens the briefing", async () => {
  const { page } = await openPage("/start/review");
  await page.setViewportSize({ width: 390, height: 844 });
  const first = page.getByRole("region", { name: "Keep the seat while a payment retries" });
  const top = (await first.boundingBox())?.y;
  expect(top).toBeLessThan(260);
  expect(await page.getByRole("navigation", { name: "Parts of the review" }).count()).toBe(0);
  await page.getByRole("button", { name: /^Changes 3/ }).click();
  await page.getByRole("menuitem", { name: "Briefing" }).click();
  await page.frameLocator("iframe").getByRole("slider").waitFor();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  expect((await first.boundingBox())?.y).toBe(top);
  await page.getByRole("button", { name: /^Changes 3/ }).click();
  await page.getByRole("menuitemradio", { name: /^Claims 5/ }).click();
  await page.getByRole("button", { name: /^The seat is held/ }).click();
  await page.getByRole("button", { name: /^The seat is held/, expanded: true }).waitFor();
});

test("a citation opens its lines, and checking leaves nothing to check", async () => {
  const { page } = await openPage("/start/claim");
  await page.getByRole("button", { name: /^A slow bank never costs/ }).click();
  await page.getByRole("button", { name: "hold.ts:12–16" }).first().click();
  await page.getByText("Only the order that holds the seat can keep it.").waitFor();
  await page.getByRole("button", { name: "Check 2 claims" }).click();
  await page.getByRole("button", { name: /^Check \d/ }).waitFor({ state: "detached" });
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
  const { page } = await openPage("/start/diff");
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
  await page.getByText("You approved earlier code.").waitFor();
  await page.getByText("1 decision to send").waitFor();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByText("2 decisions to send").waitFor();
  expect(await page.getByText("You approved earlier code.").count()).toBe(0);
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
  const { page } = await openPage("/start/diff");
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
  await page.getByText("so the bank pays twice").first().waitFor();
  await page.getByText("1 needs you").first().waitFor();
  await page.getByRole("button", { name: "Reject" }).click();
  await page.getByRole("button", { name: "Reject claim" }).click();
  await page.getByText("Nothing needs you").waitFor();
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

test("progress counts changes and code files, and names what is hidden", async () => {
  const { page } = await openPage("/start/diff");
  await page.getByText("0 of 3 changes reviewed").waitFor();
  await page.getByText("4 code files").waitFor();
  await page.getByText("2 hidden: 1 test, 1 doc").waitFor();
  await page.keyboard.press("r");
  await page.getByText("1 of 4 code files").waitFor();
  await page.getByText("0 of 3 changes reviewed").waitFor();
  await page.keyboard.press("g");
  await page.getByText("1 of 3 changes reviewed").waitFor();
  await page
    .getByRole("region", { name: "Retry only what a second attempt can fix" })
    .getByRole("button", { name: "Mark group reviewed" })
    .click();
  await page.getByText("2 of 3 changes reviewed").waitFor();
  await page.keyboard.press("g");
  await page.getByText("3 of 3 changes reviewed").waitFor();
  await page.reload();
  await page.getByText("3 of 3 changes reviewed").waitFor();

  const guard = page.getByRole("button", { name: /^checkout\.test\.ts/ });
  await page.getByRole("searchbox").fill("test");
  await guard.waitFor();
  await page.getByRole("searchbox").fill("");
  await guard.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await page.getByText("4 of 6 files").waitFor();
  expect(await guard.count()).toBe(0);

  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("menuitem", { name: "Reset progress" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset progress" }).click();
  await page.getByText("0 of 4 changes reviewed").waitFor();
  await page.reload();
  await page.getByText("0 of 4 changes reviewed").waitFor();
});

test("files are listed by folder until a change is grouped, and repeats stay folded", async () => {
  const { page } = await openPage("/start/not_grouped");
  await page.getByRole("region", { name: "src/reminders" }).waitFor();
  await page.getByRole("button", { name: "Group changes" }).click();
  await page.getByRole("region", { name: "Remind people the evening before" }).waitFor();
  await page.goto("/start/repeats");
  const desks = page.getByRole("region", { name: "Extract the rate limit" });
  const desk = desks.getByRole("button", { name: "list-crew.ts" });
  const fold = desks.getByRole("button", { name: "14 more with a similar edit" });
  await fold.click();
  await desk.waitFor();
  await fold.click();
  await desk.waitFor({ state: "detached" });
  await desks.getByRole("button", { name: "Mark group reviewed" }).click();
  await page.getByText("1 of 2 changes reviewed").waitFor();
  const checks = page.getByRole("region", { name: "Run the tests on every push" });
  expect(await checks.count()).toBe(0);
  await page.getByRole("button", { name: "Show", exact: true }).click();
  const workflow = checks.getByRole("button", { name: /^check\.yml/ });
  const support = checks.getByRole("button", { name: "1 supporting file", expanded: false });
  await support.waitFor();
  expect(await workflow.count()).toBe(0);
  await support.click();
  await workflow.waitFor();
});

test("the sidebar lists each topic once, and To review filters the same list", async () => {
  const { page } = await openPage("/start/review");
  const topics = page.getByRole("navigation", { name: "Topics" }).getByRole("link");
  const filter = page.getByRole("button", { name: /^To review/ });
  const shown = async () => (await topics.allInnerTexts()).map((text) => text.split("\n")[0]);
  const [current, waiting] = ["Keep the seat while a payment retries", "A scale bar on every page"];
  const settled = topics.filter({ hasText: "Find a ferry without reading every departure" });
  await settled.waitFor();
  const all = await shown();
  expect(new Set(all).size).toBe(all.length);
  expect(all).toEqual(expect.arrayContaining([current, waiting]));
  await filter.click();
  await settled.waitFor({ state: "detached" });
  expect(await shown()).toEqual([current, waiting]);
  await page.reload();
  await topics.first().waitFor();
  expect(await shown()).toEqual([current, waiting]);
  await filter.click();
  await settled.waitFor();

  await page.keyboard.press("ControlOrMeta+b");
  await page.getByRole("button", { name: "Show topics" }).waitFor();
  await page.reload();
  await page.getByRole("button", { name: "Show topics" }).waitFor();
});

test("search finds a topic and opens it from the keyboard", async () => {
  const { page } = await openPage("/start/review");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("legend");
  await page.getByRole("option", { name: "A legend that explains every symbol" }).waitFor();
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "A legend that explains every symbol" }).waitFor();
});

test("suggested pins and hides wait for a yes, keep the person's own, and hide nothing from search", async () => {
  const { page } = await openPage("/start/monorepo");
  const folders = (name: string) =>
    page
      .getByRole("navigation", { name })
      .getByRole("button", { expanded: false })
      .filter({ hasText: /./ });
  const pinned = folders("Pinned");
  await page.getByRole("button", { name: "Organize for me" }).click();
  await page.getByRole("checkbox", { name: "archive" }).click();
  expect(await pinned.allTextContents()).toEqual(["apps/kiosk"]);
  await page.getByRole("button", { name: "Use selected" }).click();
  await pinned.getByText("access").waitFor();
  await page.reload();
  await pinned.getByText("access").waitFor();
  expect(await pinned.allTextContents()).toEqual([
    "apps/kiosk",
    "apps/crew",
    "packages/access",
    "packages/db",
  ]);
  await page.getByRole("button", { name: "Hidden 74" }).click();
  expect(await folders("Hidden").allTextContents()).toEqual(["vendor", "generated"]);
  await page.getByRole("searchbox").fill("tile-07");
  await page.getByRole("button", { name: "tile-07.js" }).waitFor();
});

test("typing a question asks nothing until Enter, and an answer opens its lines", async () => {
  const { page } = await openPage("/start/monorepo");
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.method()));
  await page.getByRole("searchbox").pressSequentially("who owns a crossing");
  await page.getByRole("button", { name: 'Ask Files: "who owns a crossing"' }).waitFor();
  expect(sent.filter((method) => method !== "GET")).toEqual([]);
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^owns-crossing\.ts:3–5/ }).click();
  await page.getByText("Found for").waitFor();
  expect(new URL(page.url()).searchParams.get("from")).toBe("3");
  await page.getByText("return crossing.crewIds.includes(person.id);").waitFor();
});

test("the command that prints the link copies with one press", async () => {
  const { page, context } = await openPage("/start/pairing");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy" }).click();
  await page.getByRole("button", { name: "Copied" }).waitFor();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(linkCommand);
});
