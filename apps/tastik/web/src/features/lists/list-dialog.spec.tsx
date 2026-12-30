import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const words = {
  newList: "New list",
  byName: "Name it",
  description: "Message",
  editList: "Edit list",
  menu: "More actions",
  name: "Name",
  kinds: "Kind of list",
  icon: "Icon",
  colour: "Color",
  create: "Create",
  save: "Save",
  close: "Close",
  discard: "Discard",
  stepper: "Stepper",
  cart: "Cart",
  green: "Green",
  calculator: "Calculator",
  kanban: "Kanban",
  multi: "Multi",
  hideCheckboxes: "Hide checkboxes",
  showTotal: "Show the total",
} as const;

describe("one list form for New list and Edit list", () => {
  const { open } = useTestApp(1280);

  test("creates a list with its kind, icon and colour, then edits them in the same form", async () => {
    const client = await open("/", { locale: "en" });
    await page.getByRole("button", { name: words.newList }).first().click();
    const creating = page.getByRole("dialog", { name: words.newList });
    await expect.element(creating.getByRole("textbox", { name: words.description })).toHaveFocus();
    await creating.getByRole("button", { name: words.byName }).click();
    await creating.getByRole("textbox", { name: words.name, exact: true }).fill("Pantry");
    await creating.getByRole("radio", { name: words.stepper }).click();
    await creating.getByRole("button", { name: words.cart }).click();
    await creating.getByRole("button", { name: words.green }).click();
    const footer = creating.element().querySelector('[data-slot="dialog-footer"]');
    expect(
      [...(footer?.querySelectorAll("button") ?? [])].map((button) => button.textContent),
    ).toEqual([words.create]);
    await expect.element(creating.getByRole("button", { name: words.close })).toBeVisible();
    await creating.getByRole("button", { name: words.create, exact: true }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Pantry");
    const [created] = await client.listLists();
    expect(created).toMatchObject({ kind: "stepper", icon: "cart", color: "green" });

    await page.getByRole("button", { name: words.menu }).click();
    expect(
      [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent),
    ).not.toContain("Rename");
    await page.getByRole("menuitem", { name: words.editList }).click();
    const editing = page.getByRole("dialog", { name: words.editList });
    await expect
      .element(editing.getByRole("textbox", { name: words.name, exact: true }))
      .toHaveValue("Pantry");
    await expect.element(editing.getByRole("radio", { name: words.stepper })).toBeChecked();
    await expect
      .element(
        editing.getByRole("group", { name: words.icon }).getByRole("button", { name: words.cart }),
      )
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(
        editing
          .getByRole("group", { name: words.colour })
          .getByRole("button", { name: words.green }),
      )
      .toHaveAttribute("aria-pressed", "true");
    expect(
      [...editing.element().querySelectorAll("button")].filter(
        (button) => button.textContent === words.close,
      ),
    ).toEqual([]);

    await editing.getByRole("textbox", { name: words.name, exact: true }).fill("Larder");
    await editing.getByRole("button", { name: words.close }).click();
    await page.getByRole("button", { name: words.discard, exact: true }).click();
    await expect.element(editing).not.toBeInTheDocument();
    expect((await client.listLists())[0]?.name).toBe("Pantry");

    await page.getByRole("button", { name: words.menu }).click();
    await page.getByRole("menuitem", { name: words.editList }).click();
    await page.getByRole("textbox", { name: words.name, exact: true }).fill("Larder");
    await page.getByRole("button", { name: words.save, exact: true }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Larder");
    await expect.poll(async () => (await client.listLists())[0]?.name).toBe("Larder");
  });
});

describe("the list settings in New list match Edit list", () => {
  const { open } = useTestApp(1280);

  test("offers each setting only for the kinds it means something for, and keeps it", async () => {
    const client = await open("/", { locale: "en" });
    await page.getByRole("button", { name: words.newList }).first().click();
    const creating = page.getByRole("dialog", { name: words.newList });
    await creating.getByRole("button", { name: words.byName }).click();
    const hide = creating.getByRole("switch", { name: words.hideCheckboxes });
    const total = creating.getByRole("switch", { name: words.showTotal });
    await expect.element(hide).not.toBeChecked();
    await expect.element(total).not.toBeInTheDocument();

    await creating.getByRole("radio", { name: words.kanban }).click();
    await expect.element(hide).not.toBeInTheDocument();
    await expect.element(total).not.toBeInTheDocument();

    await creating.getByRole("radio", { name: words.multi }).click();
    await expect.element(total).not.toBeChecked();
    await creating.getByRole("radio", { name: words.calculator }).click();
    await expect.element(total).toBeChecked();
    await total.click();
    await hide.click();
    await creating.getByRole("textbox", { name: words.name, exact: true }).fill("Trip costs");
    await creating.getByRole("button", { name: words.create, exact: true }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Trip costs");
    expect((await client.listLists())[0]).toMatchObject({
      kind: "calculator",
      hideCheckboxes: true,
      showTotal: false,
    });

    await page.getByRole("button", { name: words.menu }).click();
    await page.getByRole("menuitem", { name: words.editList }).click();
    const editing = page.getByRole("dialog", { name: words.editList });
    await expect.element(editing.getByRole("switch", { name: words.hideCheckboxes })).toBeChecked();
    await expect.element(editing.getByRole("switch", { name: words.showTotal })).not.toBeChecked();
  });
});

describe("the list form's checks", () => {
  const { open } = useTestApp(1280);
  const invalidName = "Give it a name, up to 120 characters." as const;

  test("refuses a blank name, clears the reason once typed, and creates the list", async () => {
    const client = await open("/", { locale: "en" });
    await page.getByRole("button", { name: words.newList }).first().click();
    const creating = page.getByRole("dialog", { name: words.newList });
    await creating.getByRole("button", { name: words.byName }).click();
    const name = creating.getByRole("textbox", { name: words.name, exact: true });
    await name.fill("   ");
    await creating.getByRole("button", { name: words.create, exact: true }).click();
    await expect.element(creating.getByRole("alert")).toHaveTextContent(invalidName);
    await expect.element(name).toHaveAttribute("aria-invalid", "true");
    await expect.element(name).toHaveAccessibleDescription(invalidName);
    expect(await client.listLists()).toEqual([]);

    await name.fill("  Pantry   shelf ");
    await expect.element(creating.getByRole("alert")).not.toBeInTheDocument();
    await expect.element(name).not.toHaveAttribute("aria-invalid");
    await creating.getByRole("button", { name: words.create, exact: true }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Pantry shelf");
    expect((await client.listLists())[0]?.name).toBe("Pantry shelf");
  });

  test("Close asks before losing a typed name or an edit", async () => {
    const client = await open("/", { lists: [{ name: "Trip", kind: "simple" }] });
    const answer = (name: string) => page.getByRole("button", { name, exact: true }).click();
    const trip = (await client.listLists())[0]?.id ?? "";
    await page.getByRole("button", { name: "New list" }).first().click();
    const creating = page.getByRole("dialog", { name: "New list" });
    await creating.getByRole("button", { name: "Name it" }).click();
    await creating.getByRole("textbox", { name: "Name", exact: true }).fill("Pantry");
    await creating.getByRole("button", { name: "Close" }).click();
    await answer("Keep editing");
    await expect
      .element(creating.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Pantry");
    await creating.getByRole("button", { name: "Describe it" }).click();
    await answer("Keep editing");
    await expect
      .element(creating.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Pantry");
    await creating.getByRole("button", { name: "Close" }).click();
    await answer("Discard");
    await expect.element(creating).not.toBeInTheDocument();
    expect(await client.listLists()).toHaveLength(1);

    await page.getByRole("link", { name: /^Trip/ }).first().click();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Edit list" }).click();
    const editing = page.getByRole("dialog", { name: "Edit list" });
    await editing.getByRole("textbox", { name: "Name", exact: true }).fill("Long trip");
    await editing.getByRole("button", { name: "Close" }).click();
    await answer("Discard");
    await expect.element(editing).not.toBeInTheDocument();
    expect((await client.getList(trip)).name).toBe("Trip");
  });
});
