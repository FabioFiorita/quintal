import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CommentRoute from "../../app/projects/[projectId]/comment.tsx";
import FileRoute from "../../app/projects/[projectId]/file.tsx";
import SamplesRoute from "../../app/projects/[projectId]/samples.tsx";
import { sampleComments } from "../../kept.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const button = (name: string | RegExp) => page.getByRole("button", { name });

const area = "The pages in every app";
const projectIn = ({ samples }: { samples: () => string }) => ({
  projectId: samples().split("/")[2] ?? "",
  area,
});

test("a comment on a sample counts for every file like it, until it is removed", async () => {
  await show(<SamplesRoute />, projectIn);
  await button("11 more files like this").click();
  await expect.element(page.getByText(/^Answers with fixed/)).toBeVisible();
  await button(/^Page, /).click();
  await expect.poll(routerNavigations).toHaveLength(1);
  open(<FileRoute />);
  await page.getByText(/crossings\.find/).click();
  await button("Comment").click();
  await expect.poll(routerNavigations).toHaveLength(2);
  open(<CommentRoute />);
  await page.getByRole("textbox").fill("Name the page first.");
  await button("Add comment").click();
  await expect.poll(sampleComments.current).toMatchObject([{ body: "Name the page first." }]);
  expect(sampleComments.current()?.[0]?.alike).toHaveLength(11);
  await show(<SamplesRoute />, projectIn);
  await expect.element(page.getByText(/All 12 like it$/)).toBeVisible();
  await expect.element(button("Copy for your agent")).toBeVisible();
  await button("Remove comment: Name the page first.").click();
  await expect.element(button("Copy for your agent")).not.toBeInTheDocument();
});
