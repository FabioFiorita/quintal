import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import TopicRoute from "../../app/topics/[topicId]/index.tsx";
import { client, useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();

test("lists every review in one order, and opens the one pressed", async () => {
  const { topics } = await show(<HomeRoute />);
  await page.getByRole("button", { name: /^Show a crossing only to its own crew/ }).click();
  await expect
    .poll(routerNavigations)
    .toEqual([{ pathname: "/topics/[topicId]", params: { topicId: topics.crossing } }]);
  open(<TopicRoute />);
  await expect.element(page.getByText("Approved", { exact: true })).toBeVisible();
});

test("a review that its agent is still writing says so", async () => {
  await show(<HomeRoute />);
  const row = page.getByRole("button", { name: /^Remind people .* Being prepared/ });
  await expect.element(row.getByText("Being prepared")).toBeVisible();
});

test("archives every merged review at once", async () => {
  const { topics } = await show(<HomeRoute />);
  const storm = page.getByRole("button", { name: /^Warn before a storm tide/ });
  await expect.element(storm).toBeVisible();
  await page.getByRole("button", { name: "Archive all" }).click();
  await expect.element(page.getByText("Merged", { exact: true })).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Archived, 2" })).toBeVisible();
  expect((await client.topic(topics.storm)).topic.archivedAt).toEqual(expect.any(String));
  await client.archive(topics.storm, false);
});
