import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CodeRoute from "../../app/projects/[projectId]/code.tsx";
import CommentRoute from "../../app/projects/[projectId]/comment.tsx";
import SampledFileRoute from "../../app/projects/[projectId]/sampled-file.tsx";
import { sampleComments } from "../../kept.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const button = (name: string | RegExp) => page.getByRole("button", { name });

const area = "The pages in every app";
const projectIn = ({ code }: { code: () => string }) => ({
  projectId: code().split("/")[2] ?? "",
  tab: "samples",
  area,
});

test("a comment on a sample counts for every file like it, until it is removed", async () => {
  await show(<CodeRoute />, projectIn);
  await button("11 more files like this").click();
  await expect.element(page.getByText(/^Answers with fixed/)).toBeVisible();
  await button(/^Page, /).click();
  await expect.poll(routerNavigations).toHaveLength(1);
  open(<SampledFileRoute />);
  await page.getByText(/crossings\.find/).click();
  await button("Comment").click();
  await expect.poll(routerNavigations).toHaveLength(2);
  open(<CommentRoute />);
  await page.getByRole("textbox").fill("Name the page first.");
  await button("Add comment").click();
  await expect.poll(sampleComments.current).toMatchObject([{ body: "Name the page first." }]);
  expect(sampleComments.current()?.[0]?.alike).toHaveLength(11);
  await show(<CodeRoute />, projectIn);
  await expect.element(page.getByText(/All 12 like it$/)).toBeVisible();
  await expect.element(button("Copy for your agent")).toBeVisible();
  await button("Remove comment: Name the page first.").click();
  await expect.element(button("Copy for your agent")).not.toBeInTheDocument();
});
