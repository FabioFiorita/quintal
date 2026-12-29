import { topicDetailSchema } from "@porcelain/contracts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { build } from "vite";
import { afterAll, beforeAll, expect, onTestFinished, test } from "vitest";
import { linkCommand, reviewCommand } from "../src/features/pairing/link-command.ts";
import { comments } from "./answers.ts";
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
  await page
    .getByRole("heading", { name: "Keep the seat while a payment retries", level: 1 })
    .waitFor();
  expect(page.url()).not.toContain(world.token);
  const [cookie] = await context.cookies(`${world.url}/api/`);
  expect(cookie).toMatchObject({ httpOnly: true, path: "/api" });
  expect(cookie?.value).not.toContain(world.token);
  const kept = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(kept).not.toContain(world.token);
});

const proofOf = (page: Page) => page.getByRole("complementary", { name: "Proof" });

test("the briefing opens in the proof with its writer, and leads to a claim and back", async () => {
  const { page } = await openPage("/start/doubt");
  const proof = proofOf(page);
  await proof.getByText("The seat is held for the whole payment").waitFor();
  await page.getByRole("link", { name: "Briefing" }).click();
  await proof.getByText("Written by the agent that built this").waitFor();
  await proof.getByText("Newer commits came after it").waitFor();
  const explainer = page.frameLocator("iframe");
  await explainer.getByRole("slider").fill("5");
  await explainer.getByText("Seat 14A goes back on sale.").waitFor();
  await page.emulateMedia({ colorScheme: "dark" });
  await explainer.locator('html[data-theme="dark"]').waitFor();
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
  const old = {
    explainer: ["", "Written by the agent that built this"],
    claims: ["?claim=seat-2", "Nobody is charged twice"],
    files: ["?path=src/seats/store.ts", "store.ts"],
    history: ["?answer=gone&claim=seat-2", "Nobody is charged twice"],
  } as const;
  for (const [name, [search, shown]] of Object.entries(old)) {
    await page.goto(pathname.replace("review", name) + search);
    await proofOf(page).getByText(shown).first().waitFor();
    expect(new URL(page.url()).pathname).toBe(pathname);
  }
});

test("a topic opens on its first change, with marks that open its claims and videos", async () => {
  const { page } = await openPage("/start/review");
  await page.getByText("people lost the seat they were paying for").waitFor();
  const first = page.getByRole("region", { name: "Keep the seat while a payment retries" });
  const surprises = page.getByRole("region", { name: "What may surprise you" });
  expect((await surprises.boundingBox())?.y).toBeLessThan(300);
  expect((await first.boundingBox())?.y).toBeLessThan(520);
  await surprises.getByRole("button", { name: /A seat isn't free/ }).click();
  await proofOf(page).getByText("Checkout used to release the seat").waitFor();
  expect(await page.getByRole("button", { name: /^(Changes|Claims|Evidence)\b/ }).count()).toBe(0);
  await first.getByRole("button", { name: "1 video" }).click();
  await proofOf(page).getByText("Paying while the bank is slow").waitFor();
  await first.getByRole("button", { name: "1 claim" }).click();
  await proofOf(page).getByText("A slow bank never costs somebody their seat").waitFor();
});

test("every claim is a few steps away with doubts first, and nothing without a change is lost", async () => {
  const { page } = await openPage("/start/review");
  const proof = proofOf(page);
  await page.getByRole("button", { name: "5 claims 2 need you" }).click();
  const claims = [
    "The seat is held for the whole payment",
    "Each failure says what to do next",
    "A declined card isn't tried again",
    "A slow bank never costs somebody their seat",
    "Nobody is charged twice",
  ];
  for (const [index, title] of claims.entries()) {
    if (index > 0) await proof.getByRole("button", { name: "Next", exact: true }).click();
    await proof.getByText(title, { exact: true }).waitFor();
    await proof.getByText(`${index + 1} of 5`).waitFor();
  }
  const whole = page.getByRole("region", { name: "About the whole change" });
  await whole.getByRole("button", { name: "1 doubt" }).waitFor();
  await whole.getByRole("button", { name: "1 measurement" }).click();
  await proof.getByText("Checkout tests").waitFor();

  await page.goto("/start/settled");
  await page.getByRole("button", { name: "2 claims" }).first().waitFor();
  expect(await page.getByRole("link", { name: "Briefing" }).count()).toBe(0);
});

test("a phone opens the briefing and a claim over the review, and comes back to its place", async () => {
  const { page } = await openPage("/start/review");
  await page.setViewportSize({ width: 390, height: 844 });
  const first = page.getByRole("region", { name: "Keep the seat while a payment retries" });
  const top = (await first.boundingBox())?.y;
  const surprises = page.getByRole("region", { name: "What may surprise you" });
  expect((await surprises.boundingBox())?.y).toBeLessThan(300);
  expect(top).toBeLessThan(520);
  await page.getByRole("link", { name: "Briefing" }).click();
  await page.frameLocator("iframe").getByRole("slider").waitFor();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "5 claims 2 need you" }).click();
  await page.getByText("1 of 5").waitFor();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  expect((await first.boundingBox())?.y).toBe(top);
});

test("a citation opens its lines, and checking leaves nothing to check", async () => {
  const { page } = await openPage("/start/claim");
  await proofOf(page).getByRole("button", { name: "Previous", exact: true }).click();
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

test("a comment stays under its lines, and the agent's answer appears without a reload", async () => {
  const { page } = await openPage("/start/diff");
  const line = (number: number) =>
    page.getByRole("button", { name: `Comment on line ${number}`, exact: true });
  await line(13).hover();
  await page.mouse.down();
  await line(16).hover();
  await page.mouse.up();
  await page.getByText("Lines 13–16").waitFor();
  const box = page.getByRole("textbox", { name: "Write to the chat in T3 Code" });
  await box.fill("Is two minutes enough?");
  await line(18).click({ modifiers: ["Shift"] });
  await page.getByText("Lines 13–18").waitFor();
  expect(await box.inputValue()).toBe("Is two minutes enough?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const thread = page.getByRole("region", { name: "Comment: Is two minutes enough?" });
  await thread.getByText("T3 Code got it.").waitFor();

  const topic = `${world.url}/api${new URL(page.url()).pathname.replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.token}` };
  const { comments } = await (await page.request.get(topic, { headers })).json();
  const reply = { body: "Yes, for three attempts.", done: true };
  await page.request.post(`${topic}/comments/${comments[0].id}/reply`, { headers, data: reply });
  await thread.getByText("Yes, for three attempts.").waitFor();
  await page.getByRole("button", { name: "1 answer" }).waitFor();
  await thread.getByRole("button", { name: "Mark done" }).click();
  await page.getByRole("button", { name: "1 answer" }).waitFor({ state: "detached" });
});

test("a comment the agent didn't get says so, and can be edited and sent again", async () => {
  const { page } = await openPage("/start/comments");
  const thread = page.getByRole("region", { name: /^Comment: Can this log/ });
  await thread.getByText("T3 Code didn't get this.").waitFor();
  await thread.getByRole("button", { name: "Edit" }).click();
  const box = thread.getByRole("textbox");
  expect(await box.inputValue()).toBe("Can this log how long the answer took?");
  await thread.getByRole("button", { name: "Cancel" }).click();
  await thread.getByRole("button", { name: "Try again" }).click();
  await thread.getByText("T3 Code got it.").waitFor();
});

test("approving says what is unread, sends what waits with it, and tries again when it fails", async () => {
  const { page } = await openPage("/start/comments");
  const topic = `${world.url}/api${new URL(page.url()).pathname.replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.token}` };
  const unsent = { target: { on: "topic" }, body: comments.fails };
  await page.request.post(`${topic}/comments`, { headers, data: unsent });
  await page.getByRole("button", { name: "Comment on the whole change" }).click();
  await page.getByRole("textbox").fill("One more thing");
  const bar = page.getByRole("region", { name: "Approve change" });
  await bar.getByRole("button", { name: "Approve change" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(/files left to review$/).waitFor();
  await dialog.getByText("1 comment you haven't sent").waitFor();
  await dialog.getByText("One more thing").waitFor();
  await dialog.getByRole("button", { name: "Approve change" }).click();
  await dialog.waitFor({ state: "detached" });
  await bar.getByText("Approval not delivered").waitFor();
  await bar.getByText("T3 Code didn't get this.").waitFor();
  await bar.getByRole("button", { name: "Try again" }).click();
  await bar.getByText("Approved", { exact: false }).getByText("Commit").waitFor();
  await bar.getByText("T3 Code got it.").waitFor();
  expect(await bar.getByRole("button", { name: "Approve change" }).count()).toBe(0);
});

test("commits after an approval ask for a new one, and an older page can't give it", async () => {
  const { page } = await openPage("/start/approved_earlier");
  const bar = page.getByRole("region", { name: "Approve change" });
  await bar.getByText("New commits since you approved").waitFor();
  await bar.getByText(comments.changedAfter).waitFor();
  await page.route("**/approval", (route) => route.abort(), { times: 1 });
  await bar.getByRole("button", { name: "Approve change again" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Approve change" }).click();
  await dialog.getByText("Your machine isn't answering").waitFor();
  await bar.getByText("New commits since you approved").waitFor();
  await dialog.getByRole("button", { name: "Try again" }).click();
  await bar.getByText("T3 Code got it.").waitFor();
  const older = page.getByRole("region", { name: "About the whole change" });
  await older.getByText(comments.changedAfter).waitFor();
});

test("an answer in another review shows in the sidebar until somebody sees it", async () => {
  const { page, context } = await openPage("/start/settled");
  const topic = `${world.url}/api${new URL(page.url()).pathname.replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.token}` };
  const target = { on: "lines", path: "src/search/search.ts", startLine: 1, endLine: 1 };
  const post = async (path: string, data: object) =>
    (await page.request.post(`${topic}${path}`, { headers, data })).json();
  const { id } = await post("/comments", { target, body: "Is this built twice?" });
  await post("/send", { commentIds: [id] });
  await page.goto("/start/timing");
  const other = await context.newPage();
  await other.goto("/start/timing");
  await post(`/comments/${id}/reply`, { body: "No, once." });
  const news = { name: /^1 new answer: Find a ferry/ };
  await other.getByRole("link", news).waitFor();
  await page.getByRole("link", news).click();
  await proofOf(page).getByText("No, once.").waitFor();
  await page.getByRole("link", news).waitFor({ state: "detached" });
  await other.getByRole("link", news).waitFor({ state: "detached" });
});

test("ten tabs stay open together, and each one catches up when somebody returns to it", async () => {
  const { page, context } = await openPage("/start/diff");
  const topic = `${world.url}/api${new URL(page.url()).pathname.replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.token}` };
  const comment = async (tab: Page, body: string) => {
    const target = { on: "lines", path: "src/checkout/checkout.ts", startLine: 2, endLine: 2 };
    await page.request.post(`${topic}/comments`, { headers, data: { target, body } });
    await tab.getByRole("region", { name: `Comment: ${body}` }).waitFor();
  };
  const show = (tab: Page, visibility: "visible" | "hidden") =>
    tab.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }, visibility);

  const tabs = [page];
  while (tabs.length < 10) {
    await show(tabs.at(-1)!, "hidden");
    const tab = await context.newPage();
    await tab.goto("/start/diff");
    await proofOf(tab).locator("[data-line]").first().waitFor();
    tabs.push(tab);
  }
  await comment(tabs.at(-1)!, "Is this the tenth tab?");
  await show(tabs.at(-1)!, "hidden");
  const returned = comment(page, "Is this the first tab?");
  await show(page, "visible");
  await returned;
  await page.getByRole("region", { name: "Comment: Is this the tenth tab?" }).waitFor();
});

test("a comment on a video keeps its moment and plays from there", async () => {
  const { page } = await openPage("/start/videos");
  const proof = proofOf(page);
  const position = proof.getByRole("slider", { name: "Position" });
  const now = () =>
    proof
      .locator("video")
      .evaluateAll((all) => all.map((video) => (video as HTMLVideoElement).currentTime));
  await page.waitForFunction(() =>
    [...document.querySelectorAll("video")].every(({ readyState }) => readyState > 2),
  );
  await position.focus();
  for (let step = 0; step < 24; step++) await page.keyboard.press("ArrowRight");
  const [at = 0] = await now();
  expect(at).toBeGreaterThan(1);
  await proof.getByRole("button", { name: "Comment" }).click();
  await proof.getByRole("textbox").fill("The label jumps here.");
  await proof.getByRole("button", { name: "Send", exact: true }).click();
  await position.focus();
  await page.keyboard.press("Home");
  await expect.poll(async () => Math.max(...(await now()))).toBeLessThan(0.1);
  await proof.getByRole("button", { name: "Play from here" }).click();
  await proof.getByRole("button", { name: "Pause" }).waitFor();
  expect(Math.max(...(await now()))).toBeGreaterThanOrEqual(at - 0.05);
});

test("words selected in the briefing become a comment", async () => {
  const { page } = await openPage("/start/review");
  const proof = proofOf(page);
  await page.frameLocator("iframe").getByRole("heading", { level: 1 }).selectText();
  await proof.getByRole("button", { name: "Comment" }).click();
  await proof.getByRole("textbox").fill("For how long?");
  await proof.getByRole("button", { name: "Send", exact: true }).click();
  const thread = proof.getByRole("region", { name: "Comment: For how long?" });
  await thread.getByText("“A slow bank no longer costs you your seat”").waitFor();
  await thread.getByText("T3 Code got it.").waitFor();
  expect(await page.locator("iframe").getAttribute("sandbox")).toBe("allow-scripts");
});

test("a worktree on another branch is named", async () => {
  const { page } = await openPage("/start/other_branch");
  await page.getByText("The worktree is on print-margins.").waitFor();
});

test("Pull shows only while origin has a newer commit", async () => {
  const { page } = await openPage("/start/pull");
  const pull = page.getByRole("button", { name: "Pull", exact: true });
  await pull.click();
  await pull.waitFor({ state: "detached" });
  await page.getByRole("button", { name: /^1 supporting file/ }).waitFor();
  await page.getByText(/^Grouped by/).waitFor();
});

test("Find a file also finds what the change doesn't touch, and opens it beside the review", async () => {
  const { page } = await openPage("/start/find_file");
  await page.getByRole("button", { name: /^crossing\.ts/ }).waitFor();
  const others = page.getByRole("region", { name: "Other files" });
  expect(await others.getByText("crossing.ts", { exact: true }).count()).toBe(0);
  await others.getByRole("button", { name: /^owns-crossing\.ts/ }).click();
  await proofOf(page).getByText("return crossing.crewIds.includes(person.id);").waitFor();
  await page.getByRole("searchbox").fill("");
  await others.waitFor({ state: "detached" });
});

test("a file the change doesn't touch and a commit can both be commented on", async () => {
  const { page, problems } = await openPage("/start/find_file");
  const proof = proofOf(page);
  const comment = async (words: string) => {
    await proof.getByRole("textbox", { name: "Write to the chat in T3 Code" }).fill(words);
    await proof.getByRole("button", { name: "Send", exact: true }).click();
    await proof.getByRole("region", { name: `Comment: ${words}` }).waitFor();
  };
  await page.getByRole("button", { name: /^owns-crossing\.ts/ }).click();
  await proof.getByRole("button", { name: "Comment on line 1", exact: true }).click();
  await comment("Where does this list come from?");

  const topicId = new URL(page.url()).pathname.split("/")[2];
  const response = await page.request.get(`/api/topics/${topicId}`);
  const { topic } = topicDetailSchema.parse(await response.json());
  await page.goto(`/topics/${topicId}/review?commit=${topic.headSha}&proof=open`);
  await proof.getByRole("button", { name: "Comment", exact: true }).click();
  await comment("Say how long in the title.");
  await page.getByText(`About commit ${topic.headSha.slice(0, 9)}`).waitFor();
  expect(problems).toEqual([]);
});

test("the next file is already here when somebody opens it", async () => {
  const { page, context } = await openPage("/start/moves");
  await proofOf(page).locator("[data-line]").first().waitFor();
  await page.waitForLoadState("load");
  await page.waitForFunction(() => {
    const read = performance.getEntriesByType("resource");
    return read.filter(({ name }) => name.includes("/changes/file?")).length > 2;
  });
  await context.setOffline(true);
  await page.keyboard.press("j");
  await page.waitForURL(/path=/);
  await proofOf(page).locator("[data-line]").first().waitFor();
});

test("a review comes back where somebody left it, and never where they left another", async () => {
  const { page } = await openPage("/start/diff");
  await page.setViewportSize({ width: 1440, height: 600 });
  const { pathname } = new URL(page.url());
  const headers = { authorization: `Bearer ${world.token}` };
  const { topic } = await (
    await page.request.get(`${world.url}/api${pathname.replace("/review", "")}`, { headers })
  ).json();
  const { projectId, worktreePath } = topic;
  const data = { slug: "twin", title: "The same files again", projectId, worktreePath };
  const twin = await (await page.request.post(`${world.url}/api/topics`, { headers, data })).json();

  const scrollers = page.locator("[data-keeps-place]");
  const place = () => scrollers.evaluateAll((some) => some.map(({ scrollTop }) => scrollTop));
  const scrollTo = (tops: number[]) =>
    scrollers.evaluateAll((some, to) => {
      for (const [index, top] of to.entries()) some[index]?.scrollTo({ top });
    }, tops);
  const open = async (title: string) => {
    await page.getByRole("link", { name: title }).click();
    await page.getByRole("heading", { level: 1, name: title }).waitFor();
    await proofOf(page).locator("[data-line]").first().waitFor();
  };

  await scrollTo([90, 60]);
  await expect.poll(place).toEqual([90, 60]);
  await open(twin.title);
  await proofOf(page).getByTitle("src/checkout/checkout.ts").waitFor();
  expect(await place()).toEqual([0, 0]);
  await scrollTo([30, 20]);
  await expect.poll(place).toEqual([30, 20]);

  await open(topic.title);
  expect(new URL(page.url()).searchParams.get("path")).toBe("src/checkout/checkout.ts");
  expect(await place()).toEqual([90, 60]);
  await page.reload();
  await proofOf(page).locator("[data-line]").first().waitFor();
  expect(await place()).toEqual([90, 60]);
  await open(twin.title);
  expect(await place()).toEqual([30, 20]);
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

test("a first visit connects, and its first project appears by itself", async () => {
  const { page, problems } = await openPage("/", fresh);
  await page.getByLabel("Link or token").fill(`${fresh.url}/#token=${fresh.token}`);
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByRole("main").getByText("Nothing to review yet").waitFor();
  await page.getByText(reviewCommand).waitFor();

  await fresh.firstReview();
  await page.getByRole("heading", { name: "Read the tide from the harbor's own gauge" }).waitFor();
  expect(new URL(page.url()).pathname).toMatch(/^\/topics\/[\w-]+\/review$/);
  expect(problems.filter((problem) => !problem.includes("401"))).toEqual([]);
});

test("theme and language stay after a reload", async () => {
  const { page } = await openPage("/start/settings");
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
  expect(await isDark()).toBe(false);
  await page.getByRole("radio", { name: "Dark" }).click();
  await page.getByRole("button", { name: "Português (Brasil)" }).click();
  await page.getByRole("heading", { name: "Ajustes" }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Ajustes" }).waitFor();
  expect(await isDark()).toBe(true);
  expect(await page.locator("html").getAttribute("lang")).toBe("pt-BR");
});

test("progress counts changes and code files, and a reset starts over", async () => {
  const { page } = await openPage("/start/diff");
  await page.getByText("0 of 4 changes reviewed").waitFor();
  await page.getByText("4 code files").waitFor();
  await page.keyboard.press("r");
  await page.getByText("1 of 4 code files").waitFor();
  await page.getByText("0 of 4 changes reviewed").waitFor();
  await page.keyboard.press("g");
  await page.getByText("1 of 4 changes reviewed").waitFor();
  const retry = page.getByRole("region", { name: "Retry only what a second attempt can fix" });
  const guard = retry.getByRole("button", { name: /^checkout\.test\.ts/ });
  expect(await guard.count()).toBe(0);
  await page.getByRole("searchbox").fill("test");
  await guard.waitFor();
  await page.getByRole("searchbox").fill("");
  await guard.waitFor({ state: "detached" });
  await retry.getByRole("button", { name: "Mark group reviewed" }).click();
  await page.getByText("2 of 4 changes reviewed").waitFor();
  await retry.getByRole("button", { name: "2 files" }).waitFor();
  const saving = page.waitForRequest((request) => request.url().endsWith("/changes/reviewed"));
  await page.keyboard.press("g");
  await page.getByText("3 of 4 changes reviewed").waitFor();
  await (await saving).response();
  await page.reload();
  await page.getByText("3 of 4 changes reviewed").waitFor();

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
  await desks.getByRole("button", { name: /^4 supporting files 1 test removed/ }).waitFor();
  const checks = page.getByRole("region", { name: "Run the tests on every push" });
  const workflow = checks.getByRole("button", { name: /^check\.yml/ });
  const support = checks.getByRole("button", { name: "1 supporting file", expanded: false });
  await support.waitFor();
  expect(await workflow.count()).toBe(0);
  await support.click();
  await workflow.waitFor();
});

test("a moved file says so and where it came from, apart from fixes and each repeated edit", async () => {
  const { page } = await openPage("/start/moves");
  const screens = page.getByRole("region", { name: /^Give each screen its own folder/ });
  await screens.getByRole("heading", { name: "Keep the chosen pier after a restart" }).waitFor();
  await screens.getByRole("button", { name: /^Load the screen .* 7 files/ }).waitFor();
  await screens.getByRole("button", { name: /^Import from the new folders 15 files/ }).waitFor();
  await screens.getByRole("button", { name: /^pier\.ts .*Moved/ }).waitFor();
  await screens.getByRole("button", { name: /^8 / }).click();
  await screens.getByRole("button", { name: /^arrivals\.ts .*Moved/ }).click();
  await proofOf(page).getByText("Moved from src/screens/arrivals.ts").waitFor();
  await screens.getByRole("button", { name: /^fares\.ts .*Moved/ }).click();
  await proofOf(page).getByText("Moved from src/screens/fares.ts").waitFor();
  await proofOf(page).getByText("No lines changed").waitFor();
});

test("a finished review opens the next ready one", async () => {
  const { page } = await openPage("/start/settled");
  await page.getByRole("button", { name: "Mark group reviewed" }).first().click();
  const next = page.getByRole("link", { name: "Open next review" });
  const address = await next.getAttribute("href");
  await next.click();
  await page.waitForURL(({ pathname }) => pathname === address);
});

test("an agent's question shows in the sidebar and in search until one press answers it", async () => {
  const { page } = await openPage("/start/question");
  const mark = page.getByRole("link", { name: "1 question: Give each screen its own folder" });
  await page.keyboard.press("ControlOrMeta+k");
  const waiting = page.getByRole("dialog").getByRole("group", { name: "Needs you" });
  await waiting.getByRole("option", { name: /Give each screen its own folder/ }).waitFor();
  await page.keyboard.press("Escape");
  await mark.click();
  const thread = page.getByRole("region", { name: /links to the old screens/ });
  await thread.getByRole("button", { name: "Open the new screen Recommended" }).click();
  await thread.getByText("T3 Code got it.").waitFor();
  await mark.waitFor({ state: "detached" });
});

test("the list starts with what needs somebody, and a project shows only its own", async () => {
  const { page } = await openPage("/start/review");
  const list = page.getByRole("navigation", { name: "Reviews" });
  const titles = (part: Locator) => part.locator("a:not([aria-label])").allInnerTexts();
  const needsYou = list.getByRole("region", { name: "Needs you" });
  const others = list.getByRole("region", { name: "Other reviews" });
  await others.getByText("Find a ferry without reading every departure").waitFor();
  const first = await titles(needsYou);
  expect(first).toContain("Keep the seat while a payment retries");
  expect(first).toContain("A scale bar on every page");
  const all = await titles(list);
  expect(all).toEqual([...first, ...(await titles(others))]);
  expect(new Set(all).size).toBe(all.length);
  const pullRequest = needsYou.getByRole("link", { name: /^Open pull request/ }).first();
  expect(await pullRequest.getAttribute("href")).toMatch(/harbor-tickets\/pull\/128$/);

  const projects = page.getByRole("navigation", { name: "Projects" });
  const own = ["A scale bar on every page", "A legend that explains every symbol"];
  await projects.getByRole("button", { name: "Paper Maps, Needs you" }).click();
  await page.getByRole("heading", { name: "Paper Maps" }).waitFor();
  expect(await titles(list)).toEqual(own);
  await page.reload();
  await page.getByRole("heading", { name: "Paper Maps" }).waitFor();
  expect(await titles(list)).toEqual(own);

  await page.keyboard.press("ControlOrMeta+b");
  await page.getByRole("button", { name: "Show reviews" }).waitFor();
  await page.reload();
  await page.getByRole("button", { name: "Show reviews, Needs you" }).click();
  await projects.getByRole("button", { name: "Reviews, Needs you" }).click();
  await others.waitFor();
  expect(await titles(list)).toEqual(all);
});

test("a review is archived and undone in its row, and opens and comes back from the archive", async () => {
  const { page } = await openPage("/start/review");
  const topics = page.getByRole("navigation", { name: "Reviews" });
  const title = "Remind people the evening before";
  const row = topics.getByRole("link", { name: title });
  await topics.getByRole("button", { name: `Archive: ${title}` }).focus();
  await page.keyboard.press("Enter");
  await topics.getByRole("button", { name: `Undo: ${title}` }).waitFor();
  await page.keyboard.press("Enter");
  await topics.getByRole("button", { name: `Archive: ${title}` }).waitFor();

  await row.click();
  await page.getByRole("heading", { name: title, level: 1 }).waitFor();
  const header = page.getByRole("banner");
  await header.getByRole("button", { name: `Archive: ${title}` }).click();
  await topics.getByRole("button", { name: "Archived 2" }).waitFor();
  await page.goto("/start/review");
  await topics.getByRole("button", { name: "Archived 2" }).waitFor();
  expect(await row.count()).toBe(0);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("evening");
  await page.getByRole("option", { name: title }).click();
  await header.getByRole("button", { name: `Bring back: ${title}` }).click();
  await topics.getByRole("button", { name: "Archived 1" }).waitFor();
  await row.waitFor();
});

test("a merged review leaves the list only after it is read and somebody opens another", async () => {
  const { page } = await openPage("/start/archive");
  const topics = page.getByRole("navigation", { name: "Reviews" });
  const row = topics.getByRole("link", { name: "Warn before a storm tide" });
  await topics.getByText("Merged", { exact: true }).waitFor();
  await page.getByRole("button", { name: /^warning\.ts/ }).click();
  await proofOf(page).getByText("Move your boat").waitFor();
  await page.keyboard.press("r");
  await page.getByText("2 of 2 files").waitFor();
  await topics.getByRole("link", { name: "A scale bar on every page" }).click();
  await topics.getByRole("button", { name: "Archived 2" }).waitFor();
  expect(await row.count()).toBe(0);
});

test("search finds a topic and opens it from the keyboard", async () => {
  const { page } = await openPage("/start/review");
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

test("a file that changed again opens on the fix, and a comment lands on its line in both views", async () => {
  const { page } = await openPage("/start/changed_again");
  const proof = proofOf(page);
  const whole = proof.getByRole("button", { name: "Whole change" });
  const extra = proof.getByText("return isNight(shift) ? extra * nightRate : extra;");
  await page.getByRole("button", { name: /^overtime\.ts .*Changed again/ }).waitFor();
  await proof.getByText("const nightEnds = 6;").waitFor();
  expect(await extra.count()).toBe(0);
  await page.getByRole("button", { name: "1 answer" }).click();
  await proof.getByText("It counts as night now, until 6 in the morning.").waitFor();
  await proof.getByRole("button", { name: "Since your comment", pressed: true }).waitFor();
  expect(await extra.count()).toBe(0);

  await proof.getByRole("button", { name: "Comment on line 7", exact: true }).last().click();
  await proof.getByText("Removed line 7").waitFor();
  await proof.getByRole("textbox").fill("Keep this on one line.");
  await proof.getByRole("button", { name: "Send", exact: true }).click();
  const thread = proof.getByRole("region", { name: "Comment: Keep this on one line." });
  await thread.getByText("T3 Code got it.").waitFor();
  await whole.click();
  await extra.waitFor();
  await thread.getByText("You commented on these lines of an earlier version:").waitFor();
  await page.getByRole("button", { name: /^clock\.ts/ }).click();
  await proof.getByText("Atlantic/Azores").waitFor();
  expect(await whole.count()).toBe(0);

  const cameBack = page.getByText("1 file changed after you reviewed it");
  await cameBack.getByRole("button", { name: "overtime.ts" }).click();
  await whole.waitFor();
  await page.getByRole("button", { name: "Mark file reviewed" }).click();
  await cameBack.waitFor({ state: "detached" });
});

test("a comment on a sample goes to every file like it, in words to paste", async () => {
  const { page, context } = await openPage("/start/samples");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const samples = page.getByRole("main");
  await samples.getByRole("button", { name: "11 more files like this" }).click();
  await samples.getByRole("button", { name: /^settings\.ts .*office.*Answers with fixed/ }).click();
  await proofOf(page).getByText('export const title = "settings"').waitFor();
  await samples.getByRole("button", { name: /^Page/ }).click();
  await proofOf(page).getByRole("button", { name: "Comment on line 6", exact: true }).click();
  await proofOf(page).getByRole("button", { name: "All 12 like it", pressed: true }).waitFor();
  await page.getByRole("textbox", { name: "What should change?" }).fill("Ask who owns it first.");
  await page.getByRole("button", { name: "Add comment" }).click();
  await page.reload();
  const kept = page.getByRole("region", { name: "Your comments" });
  await kept.getByText("Ask who owns it first.").waitFor();
  await kept.getByRole("button", { name: "Copy for your agent" }).click();
  await kept.getByRole("button", { name: "Copied" }).waitFor();
  const words = await page.evaluate(() => navigator.clipboard.readText());
  expect(words).toContain("1. apps/crew/src/pages/crossing.ts:6 (");
  expect(words).toContain("Ask who owns it first.");
  expect(words.match(/^- apps\//gm)).toHaveLength(11);
  await kept.getByRole("button", { name: "Remove all" }).click();
  await kept.waitFor({ state: "detached" });
});

test("a part that couldn't be read says so and can be tried again", async () => {
  const { page } = await openPage("/start/samples_start");
  await page.getByRole("textbox", { name: "What do you want to see?" }).fill("The lighthouse");
  await page.keyboard.press("Enter");
  await page.getByText("No samples came back.").waitFor();
  await page.getByRole("button", { name: "Try again" }).waitFor();
  await page.getByRole("button", { name: "The pages in every app" }).click();
  await page.getByRole("region", { name: "Page", exact: true }).waitFor();
});

test("a comment on one of a change's samples can count for every file like it", async () => {
  const { page } = await openPage("/start/change_samples");
  const samples = page.getByRole("region", { name: "Code samples" });
  await samples.getByRole("button", { name: "Code samples Route, Rate limit" }).click();
  await samples.getByRole("button", { name: "13 more files like this" }).waitFor();
  await samples.getByRole("button", { name: /^Route/ }).click();
  await proofOf(page)
    .getByRole("button", { name: "Comment on line 8", exact: true })
    .last()
    .click();
  await proofOf(page).getByRole("button", { name: "Only here", pressed: true }).waitFor();
  await proofOf(page).getByRole("button", { name: "All 14 like it" }).click();
  await page.getByRole("textbox", { name: /Write to/ }).fill("Name the number.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await proofOf(page).getByText("- src/routes/change-piers.ts").waitFor();
  await page.reload();
  await samples.getByRole("region", { name: "Rate limit" }).waitFor();
});

test("a large change offers its samples, and says when none came back", async () => {
  const { page } = await openPage("/start/moves");
  const samples = page.getByRole("region", { name: "Code samples" });
  await samples.getByRole("button", { name: "Show samples" }).click();
  await samples.getByText("No samples came back.").waitFor();
  await samples.getByRole("button", { name: "Try again" }).waitFor();
});
