import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikApiError } from "@tastik/client";
import type { ItemDraft } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { NewListScreen } from "./screen.tsx";

function draft(name: string): ItemDraft {
  return { name, kind: null, count: null, amount: null, stage: null };
}

const beachWeekend = {
  name: "Beach weekend",
  kind: "simple",
  icon: "luggage",
  items: ["Sunscreen", "Towels", "Swimsuit", "Flip-flops"].map(draft),
};

describe("a new list on the phone", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  async function describeList(description: string, labels = english) {
    await page.getByRole("button", { name: labels.describe }).click();
    await page.getByRole("textbox", { name: labels.description }).fill(description);
    await page.getByRole("button", { name: labels.create, exact: true }).click();
  }

  test("Describe a list opens the list it made, with its items", async () => {
    const { client, analytics } = await show(<NewListScreen />, {
      before: async (local) => local.ai.answer(beachWeekend),
    });
    await describeList("Packing for a beach weekend");
    await expect.poll(routerNavigations).toHaveLength(1);
    const [list] = await client.listLists();
    expect(routerNavigations()).toEqual([`/lists/${list?.id}`]);
    expect(list).toMatchObject({ name: "Beach weekend", kind: "simple", itemCount: 4 });
    expect(analytics.read()).toContainEqual(
      expect.objectContaining({ event: "list_created", properties: { kind: "simple" } }),
    );
  });

  test("says Tastik couldn't make the list when the model fails", async () => {
    const { client } = await show(<NewListScreen />);
    await describeList("Packing for a beach weekend");
    await expect
      .element(page.getByText("Tastik couldn't make that list. Try again."))
      .toBeVisible();
    expect(await client.listLists()).toEqual([]);
    expect(routerNavigations()).toEqual([]);
  });

  test("names the day the monthly limit resets", async () => {
    await show(<NewListScreen />, {
      before: async (local) =>
        local.failNext(
          "describeList",
          new TastikApiError(429, {
            error: "ai_limit_reached",
            resetsAt: "2027-01-01T00:00:00.000Z",
          }),
        ),
    });
    await describeList("Packing for a beach weekend");
    await expect
      .element(page.getByText("You've reached this month's limit. It resets on January 1."))
      .toBeVisible();
  });

  test("still names a list by hand, with a Create button that doesn't repeat the title", async () => {
    const { client } = await show(<NewListScreen />);
    await page.getByRole("textbox", { name: "List name" }).fill("Kitchen");
    expect(page.getByText("Create list").query()).toBeNull();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect
      .poll(async () => (await client.listLists()).map(({ name }) => name))
      .toEqual(["Kitchen"]);
  });

  test("opens with no field focused, and Return doesn't create the list", async () => {
    const { client } = await show(<NewListScreen />);
    const name = page.getByRole("textbox", { name: "List name" });
    await expect.element(name).toBeVisible();
    expect(document.activeElement?.tagName).not.toMatch(/INPUT|TEXTAREA/);
    await name.click();
    await userEvent.keyboard("Kitchen{Enter}");
    await new Promise(requestAnimationFrame);
    expect(await client.listLists()).toEqual([]);
    expect(routerNavigations()).toEqual([]);
  });

  test("names a list with the icon and colour picked for it", async () => {
    const { client } = await show(<NewListScreen />);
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
      await page.getByRole("textbox", { name: w.name }).fill("Trip costs");
      await page.getByRole("button", { name: w.create, exact: true }).click();
      await expect
        .poll(async () => (await client.listLists())[0])
        .toMatchObject({ kind: "calculator", hideCheckboxes: true, showTotal: false });
    },
  );

  test("speaks Brazilian Portuguese", async () => {
    await show(<NewListScreen />, { locale: "pt-BR" });
    await describeList("Mala para a praia", portuguese);
    await expect
      .element(page.getByText("O Tastik não conseguiu criar essa lista. Tente de novo."))
      .toBeVisible();
  });
});

const english = { describe: "Describe a list", description: "Description", create: "Create" };
const portuguese = {
  describe: "Descrever uma lista",
  description: "Descrição",
  create: "Criar",
};
