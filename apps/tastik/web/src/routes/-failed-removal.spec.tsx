import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../testing.tsx";

describe("a list that can't be deleted", () => {
  const { open } = useTestApp(390);

  test("leaves at once, then comes back and says why", async () => {
    const client = await open("/", {
      lists: [{ name: "Old list", kind: "simple" }],
    });
    const answer = Promise.withResolvers<void>();
    client.deleteList = async () => {
      await answer.promise;
      throw new TypeError("Something broke");
    };
    const row = page.getByRole("link", { name: "Old list", exact: true });
    await expect.element(row).toBeVisible();
    await page.getByRole("button", { name: "More for Old list" }).click();
    await page.getByRole("menuitem", { name: "Delete list" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(row).not.toBeInTheDocument();

    answer.resolve();
    const notice = page.getByRole("alertdialog", { name: "That didn't save. Try again." });
    await expect.element(notice).toBeVisible();
    await notice.getByRole("button", { name: "Close" }).click();
    await expect.element(notice).not.toBeInTheDocument();
    await expect.element(row).toBeVisible();
  });
});
