import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CodeRoute from "../../app/projects/[projectId]/code.tsx";
import FileRoute from "../../app/projects/[projectId]/file.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const button = (name: string) => page.getByRole("button", { name, exact: true });

test("a file opens from its folder or by its name, and what Git ignores isn't there", async () => {
  await show(<CodeRoute />, ({ code }) => ({ projectId: code().split("/")[2] ?? "" }));
  await button("packages").click();
  await button("packages/access").click();
  await button("packages/access/src").click();
  await expect.element(button("packages/access/src/index.ts")).toBeVisible();
  await expect.element(button(".gitignore")).toBeInTheDocument();
  await expect.element(button(".env")).not.toBeInTheDocument();
  await page.getByRole("textbox", { name: "Find a file" }).fill("owns crossing");
  await button("packages/access/src/owns-crossing.ts").click();
  await expect.poll(routerNavigations).toHaveLength(1);
  open(<FileRoute />);
  await expect.element(page.getByText(/export function ownsCrossing/)).toBeVisible();
});
