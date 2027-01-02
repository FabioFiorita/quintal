import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Locator } from "playwright";
import { expect, onTestFinished, test, vi } from "vitest";
import { folder, openPage, pathIn, proofOf, writeReview } from "./browser.ts";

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
  await page.getByRole("button", { name: "Samples" }).click();
  await page.getByRole("textbox", { name: "What do you want to see?" }).fill("The harbor bell");
  await page.keyboard.press("Enter");
  await page.getByText(/^No answer came from ~\/\.claude-work, and this project uses/).waitFor();
  await openSettings();
  expect(await claude.inputValue()).toBe("~/.claude-work");
  await settings.getByRole("button", { name: "The usual one" }).click();
  await save.click();
  await settings.getByText("Claude Code · Opus · High · When a PR is ready").waitFor();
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

test("a comment on a sample goes to every file like it, in words to paste", async () => {
  const { page } = await openPage("/start/samples");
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
  let words = "";
  await page.exposeFunction("keepCopied", (text: string) => {
    words = text;
  });
  await page.evaluate("navigator.clipboard.writeText = window.keepCopied");
  await kept.getByRole("button", { name: "Copy for your agent" }).click();
  await kept.getByRole("button", { name: "Copied" }).waitFor();
  expect(words).toContain("1. apps/crew/src/pages/crossing.ts:6 (");
  expect(words).toContain("Ask who owns it first.");
  expect(words.match(/^- apps\//gm)).toHaveLength(11);
  await kept.getByRole("button", { name: "Remove all" }).click();
  await kept.waitFor({ state: "detached" });
});

test("a part that couldn't be read says so and can be tried again", async () => {
  const { page } = await openPage("/start/samples-start");
  await page.getByRole("textbox", { name: "What do you want to see?" }).fill("The lighthouse");
  await page.keyboard.press("Enter");
  await page.getByText(/^No answer came from ~\/\.claude,/).waitFor();
  await page.getByRole("button", { name: "Try again" }).waitFor();
  await page.getByRole("button", { name: /^The pages in every app/ }).click();
  await page.getByRole("region", { name: "Page", exact: true }).waitFor();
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
  await page.getByRole("button", { name: "Samples" }).click();
  await page.getByRole("textbox", { name: "What do you want to see?" }).waitFor();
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
