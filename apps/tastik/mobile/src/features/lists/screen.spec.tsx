import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListsScreen } from "./screen.tsx";

describe("the lists screen on the phone", () => {
  const { show } = useTestScreen();

  test("shows a list's progress once it has items, and only its kind before", async () => {
    await show(<ListsScreen />, {
      lists: [
        { name: "Lisbon trip", kind: "simple", items: [{ name: "Passport", done: true }] },
        { name: "Trip costs", kind: "calculator" },
      ],
    });
    await expect.element(page.getByText("Simple · 1 of 1 done")).toBeVisible();
    await expect.element(page.getByText("Calculator", { exact: true })).toBeVisible();
    await expect.element(page.getByText("0 of 0 done")).not.toBeInTheDocument();
  });
});
