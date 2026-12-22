import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { v4Seed } from "@tastik/client/testing";
import { beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { NewListScreen } from "./screen.tsx";

describe("a new list on the phone", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  async function nameByHand(label = english.name) {
    await page.getByRole("button", { name: label, exact: true }).click();
  }

  test("keeps a failed creation visible while editing the name", async () => {
    await show(<NewListScreen />, {
      before: async (local) => local.failNext("createList", new TypeError("offline")),
    });
    await nameByHand();
    const name = page.getByRole("textbox", { name: "List name" });
    await name.fill("Trip");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    const problem = page.getByText("Something went wrong.");
    await expect.element(problem).toBeVisible();
    await name.fill("Journey");
    await expect.element(problem).toBeVisible();
  });

  test("opens with no field focused, and Return doesn't create the list", async () => {
    const { client } = await show(<NewListScreen />);
    await expect.element(page.getByRole("textbox", { name: "Message" })).toBeVisible();
    expect(document.activeElement?.tagName).not.toMatch(/INPUT|TEXTAREA/);
    await nameByHand();
    const name = page.getByRole("textbox", { name: "List name" });
    await name.click();
    await userEvent.keyboard("Kitchen{Enter}");
    await new Promise(requestAnimationFrame);
    expect(await client.listLists()).toEqual([]);
    expect(routerNavigations()).toEqual([]);
  });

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

  test.each([
    {
      locale: "en",
      nameIt: "Name a list",
      warning: "Give it a name, up to 120 characters.",
      name: "List name",
      kanban: "Kanban",
      multi: "Multi",
      calculator: "Calculator",
      hide: "Hide checkboxes",
      total: "Show the total",
      create: "Create",
    },
    {
      locale: "pt-BR",
      nameIt: "Nomear uma lista",
      warning: "Dê um nome, com até 120 caracteres.",
      name: "Nome da lista",
      kanban: "Kanban",
      multi: "Misto",
      calculator: "Calculadora",
      hide: "Esconder as caixas de marcar",
      total: "Mostrar o total",
      create: "Criar",
    },
  ] as const)(
    "offers Edit list's settings for the kinds they mean something for, in $locale",
    async (w) => {
      const { client } = await show(<NewListScreen />, { locale: w.locale });
      await nameByHand(w.nameIt);
      const hide = page.getByRole("switch", { name: w.hide });
      const total = page.getByRole("switch", { name: w.total });
      await expect.element(hide).toBeVisible();
      expect(total.elements()).toEqual([]);
      await page.getByLabelText(w.kanban, { exact: true }).click();
      await expect.element(hide).not.toBeInTheDocument();
      await page.getByLabelText(w.multi, { exact: true }).click();
      await expect.element(total).not.toBeChecked();
      await page.getByLabelText(w.calculator, { exact: true }).click();
      await expect.element(total).toBeChecked();
      await total.click();
      await hide.click();
      const create = page.getByRole("button", { name: w.create, exact: true });
      await create.click();
      await expect.element(page.getByText(w.warning)).toBeVisible();
      await page.getByRole("textbox", { name: w.name }).fill("Café 2026");
      expect(page.getByText(w.warning).query()).toBeNull();
      await create.click();
      await expect
        .poll(() => client.listLists())
        .toMatchObject([
          { name: "Café 2026", kind: "calculator", hideCheckboxes: true, showTotal: false },
        ]);
    },
  );
});

const english = {
  describe: "Describe a list",
  name: "Name a list",
  create: "Create",
};
