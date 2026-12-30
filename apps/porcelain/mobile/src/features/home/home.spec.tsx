import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import TopicRoute from "../../app/topics/[topicId]/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();

test("lists the reviews that need somebody first, and opens the one pressed", async () => {
  const { topics } = await show(<HomeRoute />);
  await expect.element(page.getByText("Needs you")).toBeVisible();
  await page.getByRole("button", { name: /^Show a crossing only to its own crew/ }).click();
  await expect
    .poll(routerNavigations)
    .toEqual([{ pathname: "/topics/[topicId]", params: { topicId: topics.crossing } }]);
  open(<TopicRoute />);
  await expect.element(page.getByText("Approved", { exact: true })).toBeVisible();
});
