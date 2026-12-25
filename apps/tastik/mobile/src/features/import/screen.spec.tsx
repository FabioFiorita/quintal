import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldTastikPhones } from "./fixtures.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const imports = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event.startsWith("import_")).map(({ event }) => event);

afterEach(() => {
  forgetRouterNavigations();
});

describe("bringing Tastik 4's lists into the account", () => {
  const { show } = useTestScreen();

  test("IMP-1, IMP-2: the offer says what this phone holds, and the same lists arrive in the account", async () => {
    const { client, analytics } = await show(<ImportRoute />, { oldApp: oldTastikPhones.everyday });
    await expect.element(page.getByText("Lists on this device")).toBeVisible();
    await expect.element(page.getByText("6", { exact: true })).toBeVisible();
    await expect.element(page.getByText("12", { exact: true })).toBeVisible();
    await expect.element(page.getByText("3", { exact: true })).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Lists shared with you aren't included. Ask the owners for new invitations.",
        ),
      )
      .toBeVisible();

    await button("Bring them in").click();
    await expect.element(page.getByText("Import complete")).toBeVisible();
    const lists = await client.listLists();
    expect(lists.map((list) => list.name).sort()).toEqual([
      "Groceries",
      "Kitchen redo",
      "Lisbon trip costs",
      "Old ideas",
      "Weekend",
      "Welcome to Tastik",
    ]);
    expect(await client.v4ImportReceipt()).toMatchObject({
      listsCount: 6,
      itemsCount: 12,
      tagsCount: 3,
    });

    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(imports(analytics.read())).toEqual([
      "import_offered",
      "import_started",
      "import_completed",
    ]);
  });

  test("a send that fails changes nothing, and Try again brings the lists in", async () => {
    const { client, analytics } = await show(<ImportRoute />, {
      oldApp: oldTastikPhones.everyday,
    });
    client.failNext("importV4Data", new TypeError("Network request failed"));
    await button("Bring them in").click();
    await expect.element(page.getByText("Your lists didn't come in")).toBeVisible();
    expect(await client.listLists()).toEqual([]);
    expect(await client.v4ImportReceipt()).toBeNull();

    await button("Try again").click();
    await expect.element(page.getByText("Import complete")).toBeVisible();
    expect(await client.listLists()).toHaveLength(6);
    expect(analytics.read().find(({ event }) => event === "import_failed")).toEqual({
      event: "import_failed",
      properties: { code: "unreachable" },
    });
  });

  test("IMP-1: Not now leaves the account as it is, and Settings keeps a row to do it later", async () => {
    const { client } = await show(
      <>
        <ImportRoute />
        <AccountRoute />
      </>,
      { oldApp: oldTastikPhones.everyday },
    );
    await button("Not now").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(await client.listLists()).toEqual([]);
    expect(await client.v4ImportReceipt()).toBeNull();

    forgetRouterNavigations();
    await page.getByRole("button", { name: /Bring in your lists/ }).click();
    expect(routerNavigations()).toEqual(["/import"]);
  });
});
