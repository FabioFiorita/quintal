import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import TopicRoute from "../../app/topics/[topicId]/index.tsx";
import { connection } from "../../kept.ts";
import { sampleTopicId } from "../../testing/sample.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();

test("lists the reviews that need somebody first, and opens the one pressed", async () => {
  await connection.save({ address: "http://localhost", token: "teahouse" });
  const { open } = show(<HomeRoute />);
  await expect.element(page.getByText("Needs you")).toBeVisible();
  await expect.element(page.getByRole("button", { name: /^Print the menu/ })).toBeVisible();
  await page.getByRole("button", { name: /^Refund an order only once/ }).click();
  await expect
    .poll(routerNavigations)
    .toEqual([{ pathname: "/topics/[topicId]", params: { topicId: sampleTopicId } }]);
  open(<TopicRoute />);
  await expect.element(page.getByRole("button", { name: "Approve change" })).toBeVisible();
});
