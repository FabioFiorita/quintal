import { forgetRouterNavigations } from "@quintal/mobile-testing/expo-router";
import { v4Seed } from "@tastik/client/testing";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { NewListScreen } from "./screen.tsx";

describe("a new list on the phone", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  async function nameByHand(label = english.name) {
    await page.getByRole("button", { name: label, exact: true }).click();
  }

  test("returning accounts can make a basic list by name without paid customizations", async () => {
    const { client } = await show(<NewListScreen />, {
      subscribed: false,
      before: async (local) => {
        await local.importV4Data(v4Seed);
      },
    });
    await page.getByRole("textbox", { name: "List name" }).fill("Market");
    expect(page.getByRole("button", { name: english.describe }).query()).toBeNull();
    expect(page.getByLabelText("Plane", { exact: true }).query()).toBeNull();
    expect(page.getByLabelText("Teal", { exact: true }).query()).toBeNull();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect
      .poll(async () => {
        const selected = await client.v4ActiveLists();
        return (await client.listLists())
          .filter((list) => selected?.listIds.includes(list.id))
          .map((list) => list.name);
      })
      .toEqual(["Market", "Groceries"]);
  });

  test("names a list with the icon and colour picked for it", async () => {
    const { client } = await show(<NewListScreen />);
    await nameByHand();
    await page.getByRole("textbox", { name: "List name" }).fill("Trip");
    await page.getByLabelText("Plane", { exact: true }).click();
    await page.getByLabelText("Teal", { exact: true }).click();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect
      .poll(async () =>
        (await client.listLists()).map(({ name, icon, color }) => ({ name, icon, color })),
      )
      .toEqual([{ name: "Trip", icon: "plane", color: "teal" }]);
  });

  test("offers Edit list's settings for the kinds they mean something for", async () => {
    const { client } = await show(<NewListScreen />, {
      locale: "en",
    });
    await nameByHand("Name a list");
    const hide = page.getByRole("switch", {
      name: "Hide checkboxes",
    });
    const total = page.getByRole("switch", {
      name: "Show the total",
    });
    await expect.element(hide).toBeVisible();
    expect(total.elements()).toEqual([]);
    await page.getByLabelText("Kanban", { exact: true }).click();
    await expect.element(hide).not.toBeInTheDocument();
    await page.getByLabelText("Multi", { exact: true }).click();
    await expect.element(total).not.toBeChecked();
    await page.getByLabelText("Calculator", { exact: true }).click();
    await expect.element(total).toBeChecked();
    await total.click();
    await hide.click();
    const create = page.getByRole("button", {
      name: "Create",
      exact: true,
    });
    await create.click();
    await expect.element(page.getByText("Give it a name, up to 120 characters.")).toBeVisible();
    await page
      .getByRole("textbox", {
        name: "List name",
      })
      .fill("Café 2026");
    expect(page.getByText("Give it a name, up to 120 characters.").query()).toBeNull();
    await create.click();
    await expect
      .poll(() => client.listLists())
      .toMatchObject([
        { name: "Café 2026", kind: "calculator", hideCheckboxes: true, showTotal: false },
      ]);
  });
});

const english = {
  describe: "Describe a list",
  name: "Name a list",
  create: "Create",
};
