import { falseClaimId } from "@porcelain/client/sample";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CommentRoute from "../../app/topics/[topicId]/comment.tsx";
import ReviewRoute from "../../app/topics/[topicId]/index.tsx";
import ProofRoute from "../../app/topics/[topicId]/proof.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();
const button = (name: string) => page.getByRole("button", { name, exact: true });

test("rejects a claim with a reason, and takes it back", async () => {
  const { topic } = show(<ProofRoute />, { claim: falseClaimId });
  const decision = async () =>
    (await topic()).claims.find(({ id }) => id === falseClaimId)?.decision;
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
  const { topic, open } = show(<ProofRoute />, { claim: falseClaimId });
  await button("Comment").click();
  await expect.poll(routerNavigations).toMatchObject([{ pathname: "/topics/[topicId]/comment" }]);
  open(<CommentRoute />);
  await page.getByRole("textbox").fill("Lock the order first.");
  await button("Send").click();
  await expect.poll(() => routerNavigations().at(-1)).toBe("back");
  expect((await topic()).comments).toMatchObject([
    {
      target: { on: "claim", claimId: falseClaimId },
      messages: [{ by: "person", body: "Lock the order first." }],
    },
  ]);
});

test("approves the commit on the screen after saying what is unread", async () => {
  const { topic } = show(<ReviewRoute />);
  await button("Approve change").click();
  const asked = page.getByRole("dialog");
  await expect.element(asked.getByText("3 files left to review")).toBeVisible();
  await asked.getByRole("button", { name: "Approve change" }).click();
  await expect.element(page.getByText("Approved", { exact: true })).toBeVisible();
  const { comments, topic: approved } = await topic();
  expect(comments.map(({ approves }) => approves)).toEqual([approved.headSha]);
});

test("a lost connection says so, keeps the decision open, and carries on when it is back", async () => {
  const { topic, lose, findAgain } = show(<ProofRoute />, { claim: falseClaimId });
  await expect.element(button("Approve")).toBeVisible();
  lose();
  await expect.element(page.getByText("Reconnecting")).toBeVisible();
  await button("Approve").click();
  await expect.element(page.getByText("Your machine isn't answering")).toBeVisible();
  findAgain();
  await expect.element(page.getByText("Reconnecting")).not.toBeInTheDocument();
  await button("Approve").click();
  await expect.element(page.getByText("You approved it")).toBeVisible();
  expect((await topic()).claims.find(({ id }) => id === falseClaimId)?.decision).toMatchObject({
    choice: "approve",
  });
});
