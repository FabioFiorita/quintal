import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import AskRoute from "../../app/projects/[projectId]/ask.tsx";
import ReviewRoute from "../../app/topics/[topicId]/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();

test("a change without a review is asked for, and its new review has the message to copy", async () => {
  await show(<AskRoute />, ({ asks }) => ({ projectId: asks.split("/")[2] ?? "" }));
  await expect.element(page.getByText("Give every ticket desk its own route")).toBeVisible();
  await page.getByRole("button", { name: "Write the message" }).click();
  await expect
    .poll(routerNavigations, { timeout: 10_000 })
    .toMatchObject([{ pathname: "/topics/[topicId]" }]);
  open(<ReviewRoute />);
  await expect.element(page.getByText(/^Copy this message into the chat/)).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Copy", exact: true })).toBeVisible();
});
