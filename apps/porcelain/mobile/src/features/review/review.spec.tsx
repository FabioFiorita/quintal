import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import CommentRoute from "../../app/topics/[topicId]/comment.tsx";
import ReviewRoute from "../../app/topics/[topicId]/index.tsx";
import ProofRoute from "../../app/topics/[topicId]/proof.tsx";
import { client, useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const button = (name: string) => page.getByRole("button", { name, exact: true });
const lost = /^Worth fixing: Three slow attempts/;

const alertsOf = async (topicId: string) =>
  (await client.topic(topicId)).comments.filter(({ alert }) => alert);

test("an alert about a claim is sent back in one press", async () => {
  const { topics } = await show(<ReviewRoute />, (world) => ({ topicId: world.topics.seat }));
  await expect.element(page.getByRole("button", { name: lost })).toBeVisible();
  await expect.element(page.getByText(/^I was wrong about this one/)).toBeVisible();
  await button("Fix it").last().click();
  await expect.element(page.getByText("T3 Code got it.")).toBeVisible();
  const [asked] = (await alertsOf(topics.seat)).filter(({ messages }) =>
    messages[0]?.body.startsWith("A seat isn't free"),
  );
  expect(asked?.messages.at(-1)).toMatchObject({ by: "person", body: "Fix it." });
});

test("a file says it has an alert, and its diff has the alert on its line", async () => {
  await show(<ReviewRoute />, (world) => ({ topicId: world.topics.seat }));
  await page.getByRole("button", { name: "src/payments/retry.ts, 1 alert" }).click();
  await expect
    .poll(routerNavigations)
    .toMatchObject([
      { pathname: "/topics/[topicId]/proof", params: { path: "src/payments/retry.ts" } },
    ]);
  open(<ProofRoute />);
  await page.getByRole("button", { name: /^Three slow attempts.*, Worth fixing$/ }).click();
  open(<CommentRoute />);
  await expect.element(page.getByText(/The agent says the hold covers all three/)).toBeVisible();
});

test("a question is answered in one press", async () => {
  await show(<ReviewRoute />, (world) => ({ topicId: world.topics.screens }));
  await button("1 question").click();
  open(<CommentRoute />);
  await button("Open the new screen (Recommended)").click();
  await expect.element(page.getByText("T3 Code got it.")).toBeVisible();
  await expect.element(button("Open the start page")).not.toBeInTheDocument();
});

test("sends a comment on a picture and closes its sheet", async () => {
  const { topics } = await show(<ProofRoute />, (world) => ({
    topicId: world.topics.seat,
    evidence: "message",
  }));
  await button("Comment").click();
  await expect.poll(routerNavigations).toMatchObject([{ pathname: "/topics/[topicId]/comment" }]);
  open(<CommentRoute />);
  await page.getByRole("textbox").fill("Say it in fewer words.");
  await button("Send").click();
  await expect.poll(() => routerNavigations().at(-1), { timeout: 5000 }).toBe("back");
  const { comments } = await client.topic(topics.seat);
  expect(comments.filter(({ alert }) => !alert)).toMatchObject([
    {
      target: { on: "evidence", evidenceId: "message" },
      messages: [{ by: "person", body: "Say it in fewer words." }],
    },
  ]);
});

test("approves the commit on the screen after saying what is unread", async () => {
  const { topics } = await show(<ReviewRoute />, (world) => ({ topicId: world.topics.overtime }));
  await button("Approve change").click();
  const asked = page.getByRole("dialog");
  await expect.element(asked.getByText(/files? left to review$/)).toBeVisible();
  await asked.getByRole("button", { name: "Approve change" }).click();
  await expect.element(page.getByText("Approved", { exact: true })).toBeVisible();
  const { comments, topic: approved } = await client.topic(topics.overtime);
  expect(comments.flatMap(({ approves }) => approves ?? [])).toEqual([approved.headSha]);
});

test("supporting files nobody opened and files without a commit are named, and block nothing", async () => {
  const { topics } = await show(<ReviewRoute />, (world) => ({ topicId: world.topics.seat }));
  const { files } = await client.changes(topics.seat, "topic");
  const code = files.filter(({ supporting }) => !supporting);
  const mark = (reviewed: boolean) =>
    client.reviewFiles(topics.seat, { scope: "topic", reviewed, files: code });
  await mark(true);
  await expect.element(page.getByText("Still unread: 2 supporting files")).toBeVisible();
  await expect.element(page.getByText("Every file is reviewed")).not.toBeInTheDocument();
  await button("Approve change").click();
  const asked = page.getByRole("dialog");
  await expect.element(asked.getByText("2 supporting files")).toBeVisible();
  await expect.element(asked.getByText(/^1 file isn't committed yet/)).toBeVisible();
  await expect.element(asked.getByRole("button", { name: "Approve change" })).toBeEnabled();
  await mark(false);
});

test("a lost connection says so, keeps the alert open, and carries on when it is back", async () => {
  const { topics } = await show(<ReviewRoute />, (world) => ({ topicId: world.topics.seat }));
  const leave = () => button("Leave it").first();
  const alert = page.getByRole("button", { name: lost });
  await expect.element(leave()).toBeVisible();
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("The connection was lost.")));
  await expect.element(page.getByText("Reconnecting")).toBeVisible();
  await leave().click();
  await expect.element(page.getByText(/^Porcelain isn't answering/).first()).toBeVisible();
  vi.unstubAllGlobals();
  await expect.element(page.getByText("Reconnecting")).not.toBeInTheDocument();
  await expect.element(alert).toBeVisible();
  await leave().click();
  await expect.element(alert).not.toBeInTheDocument();
  expect((await alertsOf(topics.seat)).filter(({ done }) => done)).toHaveLength(1);
});
