import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikApiError } from "@tastik/client";
import { v4Seed } from "@tastik/client/testing";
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

  test("offers Describe a list first, and starts on it, when AI features are on", async () => {
    await show(<NewListScreen />);
    const describeWay = page.getByRole("button", { name: english.describe, exact: true });
    const nameWay = page.getByRole("button", { name: english.name, exact: true });
    await expect.element(describeWay).toHaveAttribute("aria-selected", "true");
    await expect.element(nameWay).toHaveAttribute("aria-selected", "false");
    expect(
      describeWay.element().compareDocumentPosition(nameWay.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expect.element(page.getByRole("textbox", { name: english.description })).toBeVisible();
    expect(page.getByRole("textbox", { name: "List name" }).query()).toBeNull();
  });

  test("with AI features off, opens on naming a list with no choice of way", async () => {
    await show(<NewListScreen />, { aiChoice: { enabled: false, consented: false } });
    await expect.element(page.getByRole("textbox", { name: "List name" })).toBeVisible();
    expect(page.getByRole("button", { name: english.describe }).query()).toBeNull();
  });

  test("Create stays pinned below the fields, where the keyboard can't hide it", async () => {
    await show(<NewListScreen />);
    await expect
      .element(page.getByTestId("keyboard-sticky").getByRole("button", { name: "Create" }))
      .toBeVisible();
  });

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

  test("says AI features aren't available when the model fails, and a list can still be named", async () => {
    const { client } = await show(<NewListScreen />);
    await describeList("Packing for a beach weekend");
    await expect
      .element(
        page.getByText(
          "AI features aren't available right now. Create the list by name, or try again later.",
        ),
      )
      .toBeVisible();
    expect(await client.listLists()).toEqual([]);
    expect(routerNavigations()).toEqual([]);
    await nameByHand();
    await page.getByRole("textbox", { name: "List name" }).fill("Beach weekend");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect.poll(() => client.listLists()).toMatchObject([{ name: "Beach weekend" }]);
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

  test("the description takes what was said from the mic in the field, and waits for Create", async () => {
    const { client, speech } = await show(<NewListScreen />, {
      before: async (local) => local.ai.answer(beachWeekend),
      speech: { reply: { transcript: "for a beach weekend" } },
    });
    const description = page.getByRole("textbox", { name: english.description });
    await description.fill("Packing");
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(description).toHaveValue("Packing for a beach weekend");
    await expect
      .element(page.getByRole("button", { name: "Dictate" }))
      .toHaveAttribute("aria-selected", "false");
    expect(speech.read()).toEqual([{ call: "listen", language: "en", locale: "en-US" }]);
    expect(await client.listLists()).toEqual([]);
    expect(routerNavigations()).toEqual([]);
    await page.getByRole("button", { name: english.create, exact: true }).click();
    await expect
      .poll(async () => (await client.listLists()).map(({ name }) => name))
      .toEqual(["Beach weekend"]);
  });

  test("shows it is listening, and stops listening on Name a list", async () => {
    const { speech } = await show(<NewListScreen />);
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect
      .element(page.getByRole("button", { name: "Stop dictating" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("textbox", { name: english.description }))
      .toHaveAttribute("placeholder", "Listening…");
    await nameByHand();
    expect(speech.read()).toEqual([
      { call: "listen", language: "en", locale: "en-US" },
      { call: "cancel" },
    ]);
    await page.getByRole("button", { name: english.describe, exact: true }).click();
    await expect
      .element(page.getByRole("button", { name: "Dictate" }))
      .toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByRole("textbox", { name: english.description }))
      .toHaveAttribute("placeholder", "Packing for a beach weekend");
  });

  test("says plainly when the microphone isn't allowed, until the person types", async () => {
    await show(<NewListScreen />, { speech: { reply: { error: "permission_denied" } } });
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(page.getByText("Allow the microphone to dictate.")).toBeVisible();
    await page.getByRole("textbox", { name: english.description }).fill("Packing");
    expect(page.getByText("Allow the microphone to dictate.").query()).toBeNull();
  });

  test("still names a list by hand, with a Create button that doesn't repeat the title", async () => {
    const { client } = await show(<NewListScreen />);
    await nameByHand();
    await page.getByRole("textbox", { name: "List name" }).fill("Kitchen");
    expect(page.getByText("Create list").query()).toBeNull();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect
      .poll(async () => (await client.listLists()).map(({ name }) => name))
      .toEqual(["Kitchen"]);
  });

  test("opens with no field focused, and Return doesn't create the list", async () => {
    const { client } = await show(<NewListScreen />);
    await expect.element(page.getByRole("textbox", { name: english.description })).toBeVisible();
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

  test("speaks Brazilian Portuguese", async () => {
    await show(<NewListScreen />, { locale: "pt-BR" });
    await describeList("Mala para a praia", portuguese);
    await expect
      .element(
        page.getByText(
          "Os recursos de IA não estão disponíveis agora. Crie a lista pelo nome ou tente de novo mais tarde.",
        ),
      )
      .toBeVisible();
  });
});

const english = {
  describe: "Describe a list",
  name: "Name a list",
  description: "Description",
  create: "Create",
};
const portuguese = {
  describe: "Descrever uma lista",
  name: "Nomear uma lista",
  description: "Descrição",
  create: "Criar",
};
