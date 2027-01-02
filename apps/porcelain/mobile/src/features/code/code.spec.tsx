import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CodeRoute from "../../app/projects/[projectId]/code.tsx";
import FileRoute from "../../app/projects/[projectId]/file.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const button = (name: string) => page.getByRole("button", { name, exact: true });

const showCode = () =>
  show(<CodeRoute />, ({ code }) => ({ projectId: code().split("/")[2] ?? "" }));

test("the code in open reviews comes first, without its settings", async () => {
  await showCode();
  await button("apps/office").click();
  await button("apps/office/src").click();
  await expect.element(button("apps/office/src/overtime.ts")).toBeVisible();
  await expect.element(button("apps/office/package.json")).not.toBeInTheDocument();
  await expect.element(button("apps/kiosk")).not.toBeInTheDocument();
});

test("a file opens from its folder or by its name, and what Git ignores isn't there", async () => {
  await showCode();
  await button("All files").click();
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
