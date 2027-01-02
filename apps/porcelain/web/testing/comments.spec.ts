import { topicDetailSchema } from "@porcelain/contracts";
import type { Page } from "playwright";
import { expect, test } from "vitest";
import { comments } from "./answers.ts";
import { openPage, pathIn, proofOf, world, writeReview } from "./browser.ts";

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
  await expect.poll(() => box.inputValue()).toBe("Is two minutes enough?");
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
  await expect.poll(() => box.inputValue()).toBe("Can this log how long the answer took?");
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
  await expect.poll(() => dialog.getByText(/committed yet/).count()).toBe(0);
  await dialog.getByRole("button", { name: "Approve change" }).click();
  await dialog.waitFor({ state: "detached" });
  await bar.getByText("Approval not delivered").waitFor();
  await bar.getByText("T3 Code didn't get this.").waitFor();
  await bar.getByRole("button", { name: "Try again" }).click();
  await bar.getByText("Approved", { exact: false }).getByText("Commit").waitFor();
  await bar.getByText("T3 Code got it.").waitFor();
  await expect.poll(() => bar.getByRole("button", { name: "Approve change" }).count()).toBe(0);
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
  await expect.poll(() => page.locator("iframe").getAttribute("sandbox")).toBe("allow-scripts");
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

test("a file that changed again opens on the fix, and a comment lands on its line in both views", async () => {
  const { page } = await openPage("/start/changed-again");
  const proof = proofOf(page);
  const whole = proof.getByRole("button", { name: "Whole change" });
  const extra = proof.getByText("return isNight(shift) ? extra * nightRate : extra;");
  await page.getByRole("button", { name: /^overtime\.ts .*Changed again/ }).waitFor();
  await proof.getByText("const nightEnds = 6;").waitFor();
  await expect.poll(() => extra.count()).toBe(0);
  await page.getByRole("button", { name: "1 answer" }).click();
  await proof.getByText("It counts as night now, until 6 in the morning.").waitFor();
  await proof.getByRole("button", { name: "Since your comment", pressed: true }).waitFor();
  await expect.poll(() => extra.count()).toBe(0);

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
  await expect.poll(() => whole.count()).toBe(0);

  const cameBack = page.getByText("1 file changed after you reviewed it");
  await cameBack.getByRole("button", { name: "overtime.ts" }).click();
  await whole.waitFor();
  await page.getByRole("button", { name: "Mark file reviewed" }).click();
  await cameBack.waitFor({ state: "detached" });
});
