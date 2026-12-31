import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import CommentRoute from "../../app/topics/[topicId]/comment.tsx";
import ReviewRoute from "../../app/topics/[topicId]/index.tsx";
import ProofRoute from "../../app/topics/[topicId]/proof.tsx";
import { client, useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const doubt = "seat-3";
const button = (name: string) => page.getByRole("button", { name, exact: true });

const ofDoubt = ({ topics }: { topics: { seat: string } }) => ({
  topicId: topics.seat,
  claim: doubt,
});
const decisionOn = async (topicId: string) =>
  (await client.topic(topicId)).claims.find(({ id }) => id === doubt)?.decision;

test("rejects a claim with a reason, and takes it back", async () => {
  const { topics } = await show(<ProofRoute />, ofDoubt);
  const decision = () => decisionOn(topics.seat);
  await button("Reject").click();
  await page.getByRole("textbox").fill("It is refunded twice when two requests come together.");
  await button("Reject claim").click();
  await expect.element(page.getByText("You rejected it")).toBeVisible();
  expect(await decision()).toMatchObject({
    choice: "reject",
    note: "It is refunded twice when two requests come together.",
  });
  await button("Undo").click();
  await expect.element(button("Reject")).toBeVisible();
  expect(await decision()).toBeUndefined();
});

test("sends a comment on a claim and closes its sheet", async () => {
  const { topics } = await show(<ProofRoute />, ofDoubt);
  await button("Comment").click();
  await expect.poll(routerNavigations).toMatchObject([{ pathname: "/topics/[topicId]/comment" }]);
  open(<CommentRoute />);
  await page.getByRole("textbox").fill("Lock the order first.");
  await button("Send").click();
  await expect.poll(() => routerNavigations().at(-1)).toBe("back");
  const { comments } = await client.topic(topics.seat);
  expect(comments.filter(({ alert }) => !alert)).toMatchObject([
    {
      target: { on: "claim", claimId: doubt },
      messages: [{ by: "person", body: "Lock the order first." }],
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

test("a lost connection says so, keeps the decision open, and carries on when it is back", async () => {
  const { topics } = await show(<ProofRoute />, ofDoubt);
  await expect.element(button("Approve")).toBeVisible();
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("The connection was lost.")));
  await expect.element(page.getByText("Reconnecting")).toBeVisible();
  await button("Approve").click();
  await expect.element(page.getByText(/^Porcelain isn't answering/).first()).toBeVisible();
  vi.unstubAllGlobals();
  await expect.element(page.getByText("Reconnecting")).not.toBeInTheDocument();
  await button("Approve").click();
  await expect.element(page.getByText("You approved it")).toBeVisible();
  expect(await decisionOn(topics.seat)).toMatchObject({ choice: "approve" });
});
