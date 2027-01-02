import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { openPage, pathIn, proofOf, world, writeReview } from "./browser.ts";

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
  const position = page.getByRole("slider", { name: "Position" });
  await expect.poll(async () => Number(await position.getAttribute("max"))).toBeGreaterThan(4);
  await position.fill("4");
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

test("a review comes back where somebody left it, and never where they left another", async () => {
  const { page } = await openPage("/start/diff");
  await page.addInitScript(() => {
    const still = new CSSStyleSheet();
    still.replaceSync("* { overflow-anchor: none }");
    document.adoptedStyleSheets = [still];
  });
  await page.reload();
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

test("the pull request says what GitHub says about it", async () => {
  const { page } = await openPage("/start/pull");
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Open pull request #24, Checks failing" })
    .waitFor();
});
