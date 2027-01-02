import { linkComputerCommand } from "@porcelain/client";
import { changesSchema, topicDetailSchema } from "@porcelain/contracts";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import playwright, { type Browser, type Locator, type Page } from "playwright";
import { build } from "vite";
import { afterAll, beforeAll, expect, onTestFinished, test, vi } from "vitest";
import { comments, stepsFor } from "./answers.ts";
import { startWorld } from "./world.ts";

const folder = mkdtempSync(join(tmpdir(), "porcelain-web-"));
let browser: Browser;
type World = Awaited<ReturnType<typeof startWorld>>;
let world: World;
let fresh: World;

beforeAll(async () => {
  const pages = join(folder, "web");
  await build({
    root: fileURLToPath(new URL("..", import.meta.url)),
    logLevel: "error",
    build: { outDir: pages, emptyOutDir: true, reportCompressedSize: false },
  });
  [browser, world, fresh] = await Promise.all([
    playwright[process.env.PORCELAIN_BROWSER === "webkit" ? "webkit" : "chromium"].launch(),
    startWorld({ folder: join(folder, "world"), pages }),
    startWorld({ folder: join(folder, "fresh"), pages, fresh: true }),
  ]);
});

afterAll(async () => {
  await browser.close();
  await Promise.all([world.stop(), fresh.stop()]);
  rmSync(folder, { recursive: true, force: true });
});

async function openPage(path: string, { url } = world, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({
    baseURL: url,
    locale: "en-US",
    viewport,
  });
  onTestFinished(() => context.close());
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems: string[] = [];
  const crashes: string[] = [];
  onTestFinished(() => expect(crashes).toEqual([]));
  page.on("pageerror", (error) => crashes.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await page.goto(path);
  await page.getByRole("heading", { level: 1 }).waitFor();
  return { page, context, problems };
}

const partField = (page: Page) =>
  page.getByRole("textbox", { name: "Which part do you want to compare?" });

const pathIn = (page: Page) => new URL(page.url()).pathname.replace("/app", "");

async function signIn(page: Page, { person } = world) {
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(person.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("signing in opens the page that was asked for, and signing out closes it", async () => {
  const { page, context } = await openPage("/start/signed-out");
  await signIn(page);
  await page
    .getByRole("heading", { name: "Keep the seat while a payment retries", level: 1 })
    .waitFor();
  const cookies = await context.cookies();
  expect(cookies.map(({ httpOnly }) => httpOnly)).not.toContain(false);
  await page.goto("/app/account");
  await page.getByRole("main").getByText(world.person.email).waitFor();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  await page.goto("/");
  await page.getByRole("heading", { name: "Know what your agent changed" }).waitFor();
});

test("a session that ended asks for a sign-in, says why, and returns to the review", async () => {
  const { page, context } = await openPage("/start/review");
  const title = page.getByRole("heading", {
    name: "Keep the seat while a payment retries",
    level: 1,
  });
  await title.waitFor();
  await context.clearCookies();
  await page.getByText("You were signed out. Sign in again to see your reviews.").waitFor();
  await signIn(page);
  await title.waitFor();
  const seen = await page.evaluate("window.__porcelain.analytics()");
  expect(seen).toEqual(
    ["review", "sign_in", "review"].map((screen) => ({
      event: "screen_viewed",
      properties: { screen, locale: "en" },
    })),
  );
});

test("a new account confirms its email before anything opens", async () => {
  const email = "nova@example.com";
  const { page } = await openPage("/start/signed-out");
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-local-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  await page.goto("/app/account");
  await page.getByText(email).waitFor();
  await world.confirmEmail(email);
  await page.getByRole("button", { name: "I've confirmed" }).click();
  await page.getByRole("heading", { name: "Account", level: 1 }).waitFor();
});

test("a new person sends an alert back, makes an account and is shown how to link a computer", async () => {
  const email = "iris@example.com";
  const { page } = await openPage("/");
  const next = () => page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("checkbox", { name: "Codex" }).check();
  await next();
  await next();
  await page.getByText("Open the one that's wrong and send it back to go on.").waitFor();
  await page.getByRole("button", { name: "A late cancellation is refused" }).click();
  await page.getByRole("button", { name: "Send it back" }).click();
  await page.getByText("Codex is on it").waitFor();
  await page.getByText("The time is checked first now.").waitFor();
  await next();
  await next();
  await page.getByRole("radio", { name: "Google" }).check();
  await next();
  await page.getByRole("heading", { name: "Codex writes the review" }).waitFor();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-local-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  await page.reload();
  await page.getByText(email).waitFor();
  await world.confirmEmail(email);
  await page.getByRole("button", { name: "I've confirmed" }).click();
  await page.getByText(linkComputerCommand).waitFor();
});

const proofOf = (page: Page) => page.getByRole("complementary", { name: "Proof" });

test("the briefing opens in the proof with its writer, and leads to the code and back", async () => {
  const { page } = await openPage("/start/diff");
  const proof = proofOf(page);
  await proof.getByRole("button", { name: "Mark file reviewed" }).waitFor();
  await page.getByRole("link", { name: "Briefing" }).click();
  await proof.getByText("Written by the agent that built this").waitFor();
  await proof.getByText("Newer commits came after it").waitFor();
  const explainer = page.frameLocator("iframe");
  await explainer.getByRole("slider").fill("5");
  await explainer.getByText("Seat 14A goes back on sale.").waitFor();
  await page.emulateMedia({ colorScheme: "dark" });
  await explainer.locator('html[data-theme="dark"]').waitFor();
  expect(await page.locator("iframe").getAttribute("sandbox")).toBe("allow-scripts");
  await explainer.getByRole("button", { name: "See the two minutes" }).click();
  await proof.getByText("const paymentMinutes = 2;").waitFor();
  await page.getByRole("button", { name: "Back to the briefing" }).click();
  await explainer.getByRole("slider").waitFor();
});

test("a link to a page of the old review opens what it named in Review", async () => {
  const { page } = await openPage("/start/review");
  const { pathname } = new URL(page.url());
  await page.goto(`${pathname.replace("review", "evidence")}?evidence=message`);
  await proofOf(page).getByText("What people read when it fails").first().waitFor();
  expect(new URL(page.url()).pathname).toBe(pathname);
});

test("a topic opens on its first change, with marks that open its videos", async () => {
  const { page } = await openPage("/start/review");
  await page.getByText("people lost the seat they were paying for").waitFor();
  const first = page.getByRole("region", { name: "Keep the seat while a payment retries" });
  const surprises = page.getByRole("region", { name: "What may surprise you" });
  await surprises.getByRole("button", { name: /A seat isn't free/ }).click();
  await proofOf(page).getByText("Checkout used to release the seat").waitFor();
  expect(await page.getByRole("button", { name: /^(Changes|Evidence)\b/ }).count()).toBe(0);
  await first.getByRole("button", { name: "1 video" }).click();
  await proofOf(page).getByText("Paying while the bank is slow").waitFor();
});

test("an alert carries the builder's opinion, and one press fixes it or leaves it", async () => {
  const { page } = await openPage("/start/review");
  const alerts = page.getByRole("region", { name: "What may surprise you" });
  await alerts.getByText("I'd keep whichever time is longer.").waitFor();
  await alerts.getByText("T3 Code is looking into this.").waitFor();
  await alerts.getByRole("button", { name: "Leave it" }).last().click();
  await alerts.getByRole("button", { name: /A seat isn't free/ }).waitFor({ state: "detached" });
  await alerts.getByText("I was wrong about this one.").waitFor();
  await alerts.getByRole("button", { name: "Fix it" }).last().click();
  await alerts.getByText("T3 Code got it.").waitFor();
  await alerts.getByRole("button", { name: /two minutes to finish/ }).click();
  const thread = proofOf(page).getByRole("region", { name: /two minutes to finish/ });
  await thread.getByText("Fix it.", { exact: true }).waitFor();
});

test("a file says it has an alert, and its diff shows the alert on its line", async () => {
  const { page } = await openPage("/start/review");
  const row = page.getByRole("button", { name: /^retry\.ts/ });
  await row.getByText("1 alert").waitFor();
  await row.click();
  const proof = proofOf(page);
  await proof.getByText(/Three slow attempts can outlast/).waitFor();
  await proof.getByText("The agent says the hold covers all three.").waitFor();
  await proof.getByRole("button", { name: "Fix it" }).click();
  await row.getByText("1 alert").waitFor({ state: "detached" });
  await proof.getByText("T3 Code got it.").waitFor();
});

test("the measurements of the whole change share one page, and a small change has no briefing", async () => {
  const { page } = await openPage("/start/review");
  const proof = proofOf(page);
  const whole = page.getByRole("region", { name: "About the whole change" });
  await whole.getByRole("button", { name: "3 measurements" }).click();
  for (const title of [
    "Checkout tests",
    "Payments that keep their seat",
    "Attempts for one payment",
  ])
    await proof.getByRole("region", { name: title }).waitFor();
  await proof.getByText("3 of 3").waitFor();

  await page.goto("/start/settled");
  await page.getByRole("button", { name: "Approve change" }).waitFor();
  expect(await page.getByRole("link", { name: "Briefing" }).count()).toBe(0);
});

test("a phone opens the briefing and an alert over the review, and comes back to its place", async () => {
  const { page } = await openPage("/start/review", world, { width: 390, height: 844 });
  const first = page.getByRole("region", { name: "Keep the seat while a payment retries" });
  await first.waitFor();
  const place = async () => (await first.boundingBox())?.y;
  const top = await place();
  await page.getByRole("link", { name: "Briefing" }).click();
  await page.frameLocator("iframe").getByRole("slider").waitFor();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  expect(await place()).toBe(top);
  const alert = page.getByRole("button", { name: /Three slow attempts/ });
  await alert.scrollIntoViewIfNeeded();
  const scrolled = await place();
  await alert.click();
  await page.getByText("The agent says the hold covers all three.").waitFor();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  expect(await place()).toBe(scrolled);
});

test("both videos load through the ticket and move together, and both pictures load", async () => {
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
  expect(src).toContain("/api/shown/");
  const part = await page.request.get(src, { headers: { range: "bytes=0-99" } });
  expect(part.status()).toBe(206);
  await page.goto("/start/pictures");
  await page.waitForFunction(() => {
    const pictures = [...document.querySelectorAll<HTMLImageElement>("aside img")];
    return pictures.length === 2 && pictures.every(({ naturalWidth }) => naturalWidth > 0);
  });
});

test("one video that fails leaves the other playing, and loads again on request", async () => {
  const { page } = await openPage("/start/diff");
  const before = readFileSync(new URL("media/before.webm", import.meta.url));
  const broken = `**/${createHash("sha256").update(before).digest("hex")}.webm`;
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

  const topic = `${world.daemon.url}/api${pathIn(page).replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.daemon.token}` };
  const detail = topicDetailSchema.parse(await (await page.request.get(topic, { headers })).json());
  const asked = detail.comments.find(({ messages }) => messages[0]?.body.endsWith("enough?"));
  const reply = { body: "Yes, for three attempts.", done: true };
  await page.request.post(`${topic}/comments/${asked?.id}/reply`, { headers, data: reply });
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
  const topic = `${world.daemon.url}/api${pathIn(page).replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.daemon.token}` };
  const unsent = { target: { on: "topic" }, body: comments.fails };
  await page.request.post(`${topic}/comments`, { headers, data: unsent });
  await page.getByRole("button", { name: "Comment on the whole change" }).click();
  await page.getByRole("textbox").fill("One more thing");
  const bar = page.getByRole("region", { name: "Approve change" });
  await bar.getByRole("button", { name: "Approve change" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(/files left to review$/).waitFor();
  await dialog.getByText(/supporting files$/).waitFor();
  await dialog.getByText("1 comment you haven't sent").waitFor();
  await dialog.getByText("One more thing").waitFor();
  expect(await dialog.getByText(/committed yet/).count()).toBe(0);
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
  const { page } = await openPage("/start/approved-earlier");
  const bar = page.getByRole("region", { name: "Approve change" });
  await bar.getByText("New commits since you approved").waitFor();
  await bar.getByText(comments.changedAfter).waitFor();
  await page.route("**/approval", (route) => route.abort(), { times: 1 });
  await bar.getByRole("button", { name: "Approve change again" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Approve change" }).click();
  await dialog.getByText("Porcelain isn't answering").waitFor();
  await bar.getByText("New commits since you approved").waitFor();
  await dialog.getByRole("button", { name: "Try again" }).click();
  await bar.getByText("T3 Code got it.").waitFor();
  const older = page.getByRole("region", { name: "About the whole change" });
  await older.getByText(comments.changedAfter).waitFor();
});

test("an answer in another review shows in the sidebar until somebody sees it", async () => {
  const { page, context } = await openPage("/start/settled");
  const topic = `${world.daemon.url}/api${pathIn(page).replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.daemon.token}` };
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

test("a comment on a group is answered there, and stays when the group gets another name", async () => {
  const { page } = await openPage("/start/pull");
  const topic = `${world.daemon.url}/api${pathIn(page).replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.daemon.token}` };
  const title = "Print a scale bar with its distance";
  const asked = "Does it print in miles too?";
  const group = page.getByRole("region", { name: title });
  await group.getByRole("button", { name: "Comment", exact: true }).click();
  await group.getByRole("textbox").fill(asked);
  await group.getByRole("button", { name: "Send" }).click();
  await group.getByText(/^Ready for your agent/).waitFor();
  const detail = await (await page.request.get(topic, { headers })).json();
  const comment = topicDetailSchema
    .parse(detail)
    .comments.find(({ messages }) => messages[0]?.body === asked);
  const answer = { body: "Only kilometres for now." };
  await page.request.post(`${topic}/comments/${comment?.id}/reply`, { headers, data: answer });
  await group.getByText(answer.body).waitFor();
  await group.getByRole("button", { name: "1 answer" }).click();
  await writeReview(page, { [title]: "Draw the scale bar" });
  await page.getByRole("region", { name: "Draw the scale bar" }).waitFor();
  const whole = page.getByRole("region", { name: "About the whole change" });
  await whole.getByText(`About the group “${title}”`).waitFor();
  await whole.getByText(answer.body).waitFor();
});

test("seven tabs stay open together, and each one catches up when somebody returns to it", async () => {
  const { page, context } = await openPage("/start/diff");
  const topic = `${world.daemon.url}/api${pathIn(page).replace("/review", "")}`;
  const headers = { authorization: `Bearer ${world.daemon.token}` };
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
  while (tabs.length < 7) {
    await show(tabs.at(-1)!, "hidden");
    const tab = await context.newPage();
    await tab.goto("/start/diff");
    await proofOf(tab).locator("[data-line]").first().waitFor();
    tabs.push(tab);
  }
  await comment(tabs.at(-1)!, "Is this the seventh tab?");
  await show(tabs.at(-1)!, "hidden");
  const returned = comment(page, "Is this the first tab?");
  await show(page, "visible");
  await returned;
  await page.getByRole("region", { name: "Comment: Is this the seventh tab?" }).waitFor();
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

test("Pull shows only while origin has a newer commit", async () => {
  const { page } = await openPage("/start/pull");
  const pull = page.getByRole("button", { name: "Pull", exact: true });
  await pull.click();
  await pull.waitFor({ state: "detached" });
  await page.getByRole("button", { name: /^1 supporting file/ }).waitFor();
  await page.getByText("There are new commits since the review was written.").waitFor();
});

test("Find a file also finds what the change doesn't touch, and opens it beside the review", async () => {
  const { page } = await openPage("/start/find-file");
  await page.getByRole("button", { name: /^crossing\.ts/ }).waitFor();
  const others = page.getByRole("region", { name: "Other files" });
  expect(await others.getByText("crossing.ts", { exact: true }).count()).toBe(0);
  await others.getByRole("button", { name: /^owns-crossing\.ts/ }).click();
  await proofOf(page).getByText("return crossing.crewIds.includes(person.id);").waitFor();
  await page.getByRole("searchbox").fill("");
  await others.waitFor({ state: "detached" });
});

test("a file the change doesn't touch and a commit can both be commented on", async () => {
  const { page, problems } = await openPage("/start/find-file");
  const proof = proofOf(page);
  const comment = async (words: string) => {
    await proof.getByRole("textbox", { name: "Write to the chat in T3 Code" }).fill(words);
    await proof.getByRole("button", { name: "Send", exact: true }).click();
    await proof.getByRole("region", { name: `Comment: ${words}` }).waitFor();
  };
  await page.getByRole("button", { name: /^owns-crossing\.ts/ }).click();
  await proof.getByRole("button", { name: "Comment on line 1", exact: true }).click();
  await comment("Where does this list come from?");

  const topicId = pathIn(page).split("/")[2];
  const response = await page.request.get(`/api/topics/${topicId}`);
  const { topic } = topicDetailSchema.parse(await response.json());
  await page.goto(`/app/topics/${topicId}/review?commit=${topic.headSha}&proof=open`);
  await proof.getByRole("button", { name: "Comment", exact: true }).click();
  await comment("Say how long in the title.");
  await page.getByText(`About commit ${topic.headSha.slice(0, 9)}`).waitFor();
  expect(problems).toEqual([]);
});

test("a review comes back where somebody left it, and never where they left another", async () => {
  const { page } = await openPage("/start/diff");
  await page.setViewportSize({ width: 1440, height: 600 });
  const headers = { authorization: `Bearer ${world.daemon.token}` };
  const { topic } = await (
    await page.request.get(`${world.daemon.url}/api${pathIn(page).replace("/review", "")}`, {
      headers,
    })
  ).json();
  const { projectId, worktreePath } = topic;
  const data = { slug: "twin", title: "The same files again", projectId, worktreePath };
  const twin = await (
    await page.request.post(`${world.daemon.url}/api/topics`, { headers, data })
  ).json();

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

  await proofOf(page).locator("[data-line]").first().waitFor();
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

test("a first visit signs in, and its first project appears by itself", async () => {
  const { page, problems } = await openPage("/", fresh);
  await page.getByRole("button", { name: "I already have an account" }).click();
  await signIn(page, fresh);
  await page.getByRole("main").getByText("Nothing to review yet").waitFor();
  await page.getByText(/\/porcelain project add/).waitFor();

  await fresh.firstReview();
  await page.getByRole("heading", { name: "Read the tide from the harbor's own gauge" }).waitFor();
  expect(pathIn(page)).toMatch(/^\/topics\/[\w-]+\/review$/);
  expect(problems.filter((problem) => !problem.includes("401"))).toEqual([]);
});

test("what happens to merged reviews is chosen once and stays", async () => {
  const { page } = await openPage("/start/projects");
  const after = page.getByRole("group", { name: "Delete automatically" });
  const saved = () =>
    page.waitForResponse(
      (one) => one.url().endsWith("/settings") && one.request().method() === "PUT",
    );
  await Promise.all([saved(), after.getByRole("button", { name: "1 month" }).click()]);
  await page.reload();
  await after.getByRole("button", { name: "1 month", pressed: true }).waitFor();
});

test("with the computer off nothing new opens, and what is open stays to read", async () => {
  const { page } = await openPage("/start/review");
  const needComputer = [
    page.getByLabel("Find a file"),
    page.getByRole("button", { name: "Approve change" }),
  ];
  for (const one of needComputer) await one.waitFor();
  world.turn("off");
  await page.getByText("workshop is off.").waitFor({ timeout: 15_000 });
  await page.getByText("The seat stays theirs for two more minutes").first().waitFor();
  await page.getByText("I was wrong about this one.").waitFor();
  expect(await page.getByRole("button", { name: "Fix it" }).count()).toBe(0);
  expect(await page.getByRole("button", { name: "Approve change" }).count()).toBe(0);

  await page.reload();
  await page.getByText("Your computer isn't answering.").nth(1).waitFor();
  world.turn("on");
  await page.getByRole("button", { name: "Try again" }).nth(1).click();
  for (const one of needComputer) await one.waitFor({ timeout: 15_000 });
});

test("theme and language stay after a reload", async () => {
  const { page } = await openPage("/start/preferences");
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
  expect(await isDark()).toBe(false);
  await page.getByRole("radio", { name: "Dark" }).click();
  await page.getByRole("button", { name: "Português (Brasil)" }).click();
  await page.getByRole("heading", { name: "Conta", level: 1 }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Conta", level: 1 }).waitFor();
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

async function writeReview(page: Page, renamed: Readonly<Record<string, string>> = {}) {
  const at = pathIn(page).replace("/review", "/changes");
  const headers = { authorization: `Bearer ${world.daemon.token}` };
  const changes = `${world.daemon.url}/api${at}`;
  const { files } = changesSchema.parse(
    await (await page.request.get(changes, { headers })).json(),
  );
  const groups = stepsFor(files.map(({ path }) => path)).map((group) => ({
    ...group,
    title: renamed[group.title] ?? group.title,
  }));
  await page.request.put(`${changes}/groups`, { headers, data: { groups } });
}

test("a change without a review is asked for in the chat that built it, and the review appears", async () => {
  const { page } = await openPage("/start/ask");
  const waiting = page.getByRole("button", { name: /^Without a review/ });
  const change = page
    .getByRole("list", { name: "Without a review" })
    .getByRole("listitem")
    .filter({ hasText: "Give every ticket desk its own route" });
  await change
    .getByRole("button", { name: /^Which chat built it: .*Fix the desks' tests/ })
    .click();
  await page.getByRole("menuitemradio", { name: /One route for each desk/ }).click();
  await change.getByRole("button", { name: "Ask T3 Code" }).click();
  const title = "Give every ticket desk its own route";
  await page.getByRole("heading", { level: 1, name: title }).waitFor();
  await page.getByText("T3 Code is writing the review.").waitFor();
  await writeReview(page);
  await page.getByText("T3 Code is writing the review.").waitFor({ state: "detached" });
  await change.waitFor({ state: "detached" });
  await page.getByText("Keep every screen in one folder").waitFor();
  await waiting.click();
  await page.getByText("Keep every screen in one folder").waitFor({ state: "detached" });
});

test("a project's first review waits for its agent, and Start sends that agent to look", async () => {
  const { page } = await openPage("/start/setup");
  const setup = page.getByRole("region", { name: "Set up Paper Maps" });
  const start = setup.getByRole("button", { name: "Start" });
  await page.getByRole("region", { name: /^(Print|Draw) .*scale bar/ }).waitFor();
  await setup.getByRole("button", { name: "Claude Code", pressed: true }).waitFor();
  expect(await start.isDisabled()).toBe(true);
  await setup.getByRole("button", { name: "The usual one" }).click();
  await setup.getByRole("combobox", { name: "Model" }).click();
  await page.getByRole("option", { name: "Sonnet" }).click();
  await start.click();
  const alerts = page.getByRole("region", { name: "What may surprise you" });
  await alerts.getByRole("button", { name: /never 2 km/ }).waitFor();
  expect(await setup.count()).toBe(0);
  await page.goto("/start/projects");
  const settings = page.getByRole("region", { name: "Paper Maps" });
  await settings.getByText("Claude Code · Sonnet · High · Only when I ask").waitFor();
});

test("a project's settings keep its agent, its account and when Porcelain asks, and a folder that doesn't answer is named", async () => {
  const home = join(folder, "home");
  mkdirSync(join(home, ".claude-work"), { recursive: true });
  vi.stubEnv("HOME", home);
  onTestFinished(() => void vi.unstubAllEnvs());
  const { page } = await openPage("/start/ask");
  const settings = page.getByRole("dialog").getByRole("region", { name: "Harbor Tickets" });
  const claude = settings.getByLabel("Claude Code folder");
  const save = settings.getByRole("button", { name: "Save" });
  const letter = page
    .getByRole("navigation", { name: "Projects" })
    .getByRole("button", { name: /^Harbor/ });
  const openSettings = async () => {
    await letter.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Project settings" }).click();
  };
  await openSettings();
  await settings.getByText("Claude Code · Opus · High · Only when I ask").waitFor();
  await settings.getByRole("button", { name: "When a PR is ready" }).click();
  await settings.getByRole("button", { name: "Another one" }).click();
  expect(await save.isDisabled()).toBe(true);
  await claude.fill("~/.claude-wrok");
  await save.click();
  await settings.getByText("That folder isn't on the computer with this project.").waitFor();
  await claude.fill("~/.claude-work");
  await save.click();
  const chosen = "Claude Code · Opus · High · ~/.claude-work · When a PR is ready";
  await settings.getByText(chosen).waitFor();
  await page.reload();
  await page.getByRole("link", { name: "Code" }).click();
  await page.getByRole("button", { name: "Patterns" }).click();
  await partField(page).fill("The harbor bell");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Find patterns" }).click();
  await page.getByText(/^No answer came from ~\/\.claude-work, and this project uses/).waitFor();
  await openSettings();
  expect(await claude.inputValue()).toBe("~/.claude-work");
  await settings.getByRole("button", { name: "The usual one" }).click();
  await save.click();
  await settings.getByText("Claude Code · Opus · High · When a PR is ready").waitFor();
});

test("usage numbers stay off once they are turned off", async () => {
  const { page } = await openPage("/start/preferences");
  const usage = page.getByRole("switch", { name: "Share usage numbers" });
  await expect.poll(() => usage.isChecked()).toBe(true);
  await usage.click();
  await page.reload();
  await expect.poll(() => usage.isChecked()).toBe(false);
});

test("files are listed by folder until the review is written, and repeats stay folded", async () => {
  const { page } = await openPage("/start/not-written");
  await page.getByRole("region", { name: "src/reminders" }).waitFor();
  await page.getByRole("button", { name: "Write the message" }).click();
  await page.getByText("Copy this message into the chat that built the change.").waitFor();
  await page.getByRole("button", { name: "Copy", exact: true }).waitFor();
  await writeReview(page);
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

test("a quick step folds what only moved, opens the file whose code changed, and says how much is routine", async () => {
  const { page } = await openPage("/start/moves");
  await page.getByText("37 files: 26 routine, 11 to read.").waitFor();
  const screens = page.getByRole("region", { name: "Move the screens to features/" });
  await screens.getByText("8 moved", { exact: true }).waitFor();
  await screens.getByText("1 with edited code", { exact: true }).waitFor();
  await screens.getByRole("heading", { name: "The code changed in these" }).waitFor();
  await screens.getByRole("button", { name: /^pier\.ts .*Moved/ }).waitFor();
  await screens.getByRole("button", { name: /^Import from the new folders 15 files/ }).waitFor();
  await screens.getByRole("button", { name: /^Moved screens 8 files/ }).click();
  await screens.getByRole("button", { name: /^arrivals\.ts .*Moved/ }).click();
  await proofOf(page).getByText("Moved from src/screens/arrivals.ts").waitFor();
  await screens.getByRole("button", { name: /^fares\.ts .*Moved/ }).click();
  await proofOf(page).getByText("Moved from src/screens/fares.ts").waitFor();
  await proofOf(page).getByText("No lines changed").waitFor();
});

test("an agent's question shows in the sidebar and in search until one press answers it", async () => {
  const { page } = await openPage("/start/question");
  const mark = page.getByRole("link", { name: "1 question: Give each screen its own folder" });
  await page.keyboard.press("ControlOrMeta+k");
  const waiting = page.getByRole("dialog").getByRole("group", { name: "Reviews" });
  await waiting.getByRole("option", { name: /Give each screen its own folder/ }).waitFor();
  await page.keyboard.press("Escape");
  await mark.click();
  const file = page.getByRole("button", { name: /^app\.ts/ });
  await file.getByText("1 question").waitFor();
  const thread = proofOf(page).getByRole("region", { name: /links to the old screens/ });
  await thread.getByRole("button", { name: "Open the new screen Recommended" }).click();
  await thread.getByText("T3 Code got it.").waitFor();
  await mark.waitFor({ state: "detached" });
  await file.getByText("1 question").waitFor({ state: "detached" });
});

test("the list is one order with the merged apart, and a project shows only its own", async () => {
  const { page } = await openPage("/start/review");
  const list = page.getByRole("navigation", { name: "Reviews" });
  const titles = (part: Locator) => part.locator("a:not([aria-label])").allInnerTexts();
  const merged = list.getByRole("region", { name: "Merged" });
  await merged.getByText("Warn before a storm tide").waitFor();
  const all = await titles(list);
  expect(all).toContain("Keep the seat while a payment retries");
  expect(all).toContain("Find a ferry without reading every departure");
  expect(all.slice(-1)).toEqual(await titles(merged));
  expect(new Set(all).size).toBe(all.length);
  const pullRequest = list.getByRole("link", { name: /^Open pull request/ }).first();
  expect(await pullRequest.getAttribute("href")).toMatch(/harbor-tickets\/pull\/128$/);

  const projects = page.getByRole("navigation", { name: "Projects" });
  const own = ["A scale bar on every page", "A legend that explains every symbol"];
  await projects.getByRole("button", { name: "Harbor Tickets, Needs you" }).waitFor();
  await projects.getByRole("button", { name: "Paper Maps", exact: true }).click();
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
  await merged.waitFor();
  expect(await titles(list)).toEqual(all);
});

test("every merged review is archived at once, and says so when it can't be", async () => {
  const { page } = await openPage("/start/review");
  const list = page.getByRole("navigation", { name: "Reviews" });
  const merged = list.getByRole("region", { name: "Merged" });
  const title = "Warn before a storm tide";
  await page.route("**/archive", (route) => route.abort(), { times: 1 });
  await merged.getByRole("button", { name: "Archive all" }).click();
  await merged.getByText("Porcelain isn't answering").waitFor();
  await merged.getByText(title).waitFor();
  await merged.getByRole("button", { name: "Archive all" }).click();
  await merged.waitFor({ state: "detached" });
  await list.getByRole("button", { name: "Archived 2" }).click();
  await list.getByRole("link", { name: title }).click();
  await page
    .getByRole("banner")
    .getByRole("button", { name: `Bring back: ${title}` })
    .click();
  await merged.getByText(title).waitFor();
});

test("a review is archived and undone in its row, and opens and comes back from the archive", async () => {
  const { page } = await openPage("/start/review");
  const topics = page.getByRole("navigation", { name: "Reviews" });
  const title = "Remind people the evening before";
  const row = topics.getByRole("link", { name: title });
  await row.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Archive" }).click();
  const undo = topics.getByRole("button", { name: `Undo: ${title}` });
  await undo.click();
  await undo.waitFor({ state: "detached" });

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

test("an archived review is deleted for good only after a question", async () => {
  const { page } = await openPage("/start/review");
  const topics = page.getByRole("navigation", { name: "Reviews" });
  const row = topics.getByRole("link", { name: "A legend that explains every symbol" });
  await row.click({ button: "right" });
  expect(await page.getByRole("menuitem", { name: "Delete" }).count()).toBe(0);
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await page.goto("/start/review");
  await topics.getByRole("button", { name: /^Archived/ }).click();
  await row.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete review" }).click();
  await row.waitFor({ state: "detached" });
});

test("a label is added to a review with a right-click, and finds it in search", async () => {
  const { page } = await openPage("/start/review");
  const topics = page.getByRole("navigation", { name: "Reviews" });
  const row = topics.getByRole("listitem").filter({ hasText: "A scale bar on every page" });
  await row.click({ button: "right" });
  const labels = page.getByRole("menuitem", { name: "Labels" });
  await labels.click();
  await page.getByRole("menuitemcheckbox", { name: "routine", checked: false }).click();
  await row.getByText("routine", { exact: true }).waitFor();
  await row.click({ button: "right" });
  await labels.click();
  await page.getByRole("menuitem", { name: "New label…" }).click();
  await page.getByRole("textbox", { name: "New label" }).fill("print");
  await page.keyboard.press("Enter");
  await row.getByText("print", { exact: true }).waitFor();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("print");
  await page.getByRole("option", { name: "A scale bar on every page" }).waitFor();
});

test("the pull request says what GitHub says about it", async () => {
  const { page } = await openPage("/start/pull");
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Open pull request #24, Checks failing" })
    .waitFor();
});

test("a file that changed again opens on the fix, and a comment lands on its line in both views", async () => {
  const { page } = await openPage("/start/changed-again");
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

test("two ways of the same job open side by side, and a thread starts about them", async () => {
  const { page } = await openPage("/start/patterns");
  const patterns = page.getByRole("navigation", { name: "Patterns" });
  await patterns.getByText("6 are the same. 4 are different, in 2 ways.").waitFor();
  const forms = page.getByRole("region", { name: "Forms" });
  await forms.getByText("apps/kiosk/src/forms/refund.ts").waitFor();
  await forms.getByText("apps/office/src/forms/pay-overtime.ts").waitFor();
  await patterns.getByRole("button", { name: "Empties the form first 1" }).click();
  await forms
    .getByRole("heading", { name: "Empties the form first, beside “Says it failed”" })
    .waitFor();
  await page.reload();
  await forms.getByText("form.reset();").waitFor();
  await forms.getByRole("button", { name: "4 of 6" }).click();
  await page.getByRole("menuitemradio", { name: "close-pier.ts" }).click();
  await forms.getByText("apps/office/src/forms/close-pier.ts").waitFor();
  await forms.getByRole("button", { name: "Start thread" }).click();
  const thread = page.getByRole("dialog", { name: "Start a thread" });
  await thread.getByText("It runs in T3 Code with Claude Code, claude-opus-5-6").waitFor();
  await thread.getByRole("button", { name: "Make them alike" }).click();
  const message = await thread.getByRole("textbox", { name: "Message" }).inputValue();
  expect(message).toContain("Make these work like “Says it failed”");
  expect(message).toContain("- apps/kiosk/src/forms/lost-item.ts:6\n");
  expect(message).toContain("Says it failed, 6 of 10: Nothing closes until it's saved.");
  await thread.getByRole("button", { name: "Start thread" }).click();
  await thread.getByText("The thread started. You can follow it in T3 Code.").waitFor();
});

test("a part is read only when asked, and says so when nothing comes back", async () => {
  const { page } = await openPage("/start/patterns-start");
  await page.getByRole("button", { name: /^Crew app/ }).click();
  await page.getByText(/^One agent reads this part/).waitFor();
  await page.getByRole("button", { name: "All places" }).click();
  await partField(page).fill("The lighthouse");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Find patterns" }).click();
  await page.getByText(/^No answer came from ~\/\.claude,/).waitFor();
  await page.getByRole("button", { name: "Try again" }).waitFor();
  await page.getByRole("button", { name: "All places" }).click();
  await page.getByRole("button", { name: /^The forms and pages in every app/ }).click();
  await page.getByRole("heading", { name: /^Three forms say “Saved”/ }).waitFor();
});

test("any file of a project opens without a review, and what Git ignores isn't there", async () => {
  const { page } = await openPage("/start/files");
  const files = page.getByRole("main");
  const named = (name: string) => files.getByRole("button", { name, exact: true });
  for (const folder of ["apps", "crew", "src"]) await named(folder).click();
  await named("server.ts").click();
  await proofOf(page).getByText("export { crossingPage }").waitFor();
  await named(".gitignore").waitFor();
  expect(await named(".env").count()).toBe(0);
  const find = files.getByRole("searchbox", { name: "Find a file" });
  await find.fill("owns crossing");
  await files.getByRole("button", { name: /^owns-crossing\.ts/ }).click();
  await proofOf(page).getByText("export function ownsCrossing").waitFor();
  await find.fill(".env");
  await files.getByText("No file has that name.").waitFor();
  await page.goto(page.url().replace(/path=.*/, "path=.env"));
  await proofOf(page).getByText("It isn't there any more.").waitFor();
  await page.getByRole("button", { name: "Patterns" }).click();
  await partField(page).waitFor();
});

test("a removed project goes with its reviews, from its letter, after a question", async () => {
  const { page } = await openPage("/start/setup");
  const letter = page
    .getByRole("navigation", { name: "Projects" })
    .getByRole("button", { name: /^Paper Maps/ });
  await letter.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Remove project" }).click();
  const question = page.getByRole("dialog", { name: "Remove Paper Maps?" });
  await question
    .getByText(/^Its .*deleted for good.*The repository on the computer isn't/)
    .waitFor();
  await question.getByRole("button", { name: "Remove project" }).click();
  await question.waitFor({ state: "detached" });
  await letter.waitFor({ state: "detached" });
  await page.getByText("A scale bar on every page").waitFor({ state: "detached" });
  expect(pathIn(page)).not.toBe("/start/setup");
});
