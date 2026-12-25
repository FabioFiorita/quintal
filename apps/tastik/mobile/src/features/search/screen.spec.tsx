import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { SearchScreen } from "./screen.tsx";

const wording = {
  field: "Search lists, items and tags",
  none: "Nothing matches “zebra”.",
  failed: "Something went wrong.",
} as const;

describe("searching on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => forgetRouterNavigations());

  test("finds an item, says when nothing matches, and Cancel goes back", async () => {
    const { client } = await show(<SearchScreen />, {
      locale: "en",
      lists: [{ name: "Trip", kind: "simple", items: [{ name: "Passport" }] }],
    });
    const field = page.getByPlaceholder(wording.field);
    await field.fill("passp");
    await page.getByRole("button", { name: /Passport/ }).click();
    expect(routerNavigations().at(-1)).toMatch(/^\/lists\/[^/]+\/items\/[^/]+$/);
    await field.fill("zebra");
    await expect.element(page.getByText(wording.none)).toBeVisible();
    client.failNext("search", new Error("connection reset"));
    await field.fill("passport");
    await expect.element(page.getByText(wording.failed)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    expect(routerNavigations().at(-1)).toBe("/");
  });
});
