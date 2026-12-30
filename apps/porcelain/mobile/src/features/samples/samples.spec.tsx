import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CommentRoute from "../../app/projects/[projectId]/comment.tsx";
import FileRoute from "../../app/projects/[projectId]/file.tsx";
import SamplesRoute from "../../app/projects/[projectId]/samples.tsx";
import { sampleComments } from "../../kept.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show } = useTestScreen();
const button = (name: string | RegExp) => page.getByRole("button", { name });

test("a comment on a sample counts for every file like it, until it is removed", async () => {
  const place = { projectId: "teahouse", area: "The refunds" };
  const { open } = show(<SamplesRoute />, place);
  await button("2 more files like this").click();
  await expect.element(page.getByText("Saves without asking")).toBeVisible();
  await button("Refund step, refund.ts").click();
  await expect.poll(routerNavigations).toHaveLength(1);
  open(<FileRoute />);
  await page.getByText(/bank\.send/).click();
  await button("Comment").click();
  await expect.poll(routerNavigations).toHaveLength(2);
  open(<CommentRoute />);
  await page.getByRole("textbox").fill("Lock the order first.");
  await button("Add comment").click();
  await expect.poll(sampleComments.current).toMatchObject([
    {
      path: "src/refunds/refund.ts",
      startLine: 7,
      endLine: 7,
      body: "Lock the order first.",
      alike: ["src/refunds/refund-button.ts", "src/orders.ts"],
    },
  ]);
  show(<SamplesRoute />, place);
  await expect.element(page.getByText("refund.ts:7, All 3 like it")).toBeVisible();
  await expect.element(button("Copy for your agent")).toBeVisible();
  await button("Remove comment: Lock the order first.").click();
  await expect.element(button("Copy for your agent")).not.toBeInTheDocument();
});
