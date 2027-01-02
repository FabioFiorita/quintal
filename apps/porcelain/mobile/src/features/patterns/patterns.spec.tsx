import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import CodeRoute from "../../app/projects/[projectId]/code.tsx";
import PatternRoute from "../../app/projects/[projectId]/pattern.tsx";
import AreaRoute from "../../app/projects/[projectId]/patterns.tsx";
import ThreadRoute from "../../app/projects/[projectId]/thread.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const { show, open } = useTestScreen();
const button = (name: string | RegExp) => page.getByRole("button", { name });

test("a pattern opens with two ways of the same job, and a thread starts about them", async () => {
  await show(<CodeRoute />, ({ code }) => ({
    projectId: code().split("/")[2] ?? "",
    tab: "patterns",
  }));
  await button("The forms and pages in every app").click();
  await expect.poll(routerNavigations).toHaveLength(1);
  open(<AreaRoute />);
  await button("Forms, 10 files").click();
  await expect.poll(routerNavigations).toHaveLength(2);
  open(<PatternRoute />);
  await expect.element(page.getByText(/^Three forms say “Saved”/)).toBeVisible();
  await button("Says it saved anyway, choose another way").click();
  await button("Empties the form first, 1").click();
  await expect.element(page.getByText("apps/kiosk/src/forms/lost-item.ts")).toBeVisible();
  await button("Start thread").click();
  await expect.poll(routerNavigations).toHaveLength(3);
  open(<ThreadRoute />);
  await button("Make them alike").click();
  await expect
    .element(page.getByRole("textbox", { name: "Message" }))
    .toHaveValue(expect.stringContaining("- apps/kiosk/src/forms/lost-item.ts:6\n"));
  await button("Start thread").click();
  await expect.element(page.getByText(/^The thread started/)).toBeVisible();
});
