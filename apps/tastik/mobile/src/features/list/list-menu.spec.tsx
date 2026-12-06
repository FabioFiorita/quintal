import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { ListSeed } from "@tastik/client/local";
import { limits } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

const list = <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />;
const chores: ListSeed = { name: "Chores", kind: "simple", items: [{ name: "Dishes" }] };
const sideProject: ListSeed = {
  name: "Side project",
  kind: "simple",
  items: [{ name: "Landing page" }],
};

const menuOption = (name: string) => page.getByRole("button", { name, exact: true });
const asking = (name: string) => page.getByRole("alertdialog", { name });
const alerts = () => page.getByRole("alertdialog").elements();

async function openMenu(label = "More actions") {
  await page.getByRole("button", { name: label }).click();
}

describe("the list menu on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => forgetRouterNavigations());

  async function showWithFile({ lapsed = false } = {}) {
    const ids = { list: "" };
    const shown = await show(list, {
      lists: [sideProject],
      before: async (local) => {
        const [summary] = await local.listLists();
        ids.list = summary?.id ?? "";
        const [item] = (await local.getList(ids.list)).items;
        await local.addAttachment(ids.list, item?.id ?? "", {
          id: local.newId(),
          name: "brief.txt",
          file: new Blob(["Hero copy"], { type: "text/plain" }),
        });
        if (lapsed) local.lapse();
      },
    });
    const names = async () => (await shown.client.listLists()).map(({ name }) => name).sort();
    return { ...shown, listId: ids.list, names };
  }

  test.each([
    {
      locale: "en",
      menu: "More actions",
      options: [
        "Edit list",
        "Manage tags",
        "Share",
        "Copy as Markdown",
        "Duplicate",
        "Delete list",
      ],
    },
    {
      locale: "pt-BR",
      menu: "Mais ações",
      options: [
        "Editar lista",
        "Gerenciar etiquetas",
        "Compartilhar",
        "Copiar como Markdown",
        "Duplicar",
        "Apagar lista",
      ],
    },
  ] as const)("offers the list's own actions in $locale", async ({ locale, menu, options }) => {
    await show(list, { locale, lists: [chores] });
    await openMenu(menu);
    for (const option of options) await expect.element(menuOption(option)).toBeVisible();
  });

  test("Manage tags opens the list's tags", async () => {
    const { client } = await show(list, { lists: [chores] });
    const [summary] = await client.listLists();
    await openMenu();
    await menuOption("Manage tags").click();
    expect(routerNavigations()).toEqual([`/lists/${summary?.id}/tags`]);
  });

  test("duplicates a list without files straight away and opens the copy", async () => {
    const { client } = await show(list, { lists: [chores] });
    await openMenu();
    await menuOption("Duplicate").click();
    await expect
      .poll(async () => (await client.listLists()).map(({ name }) => name).sort())
      .toEqual(["Chores", "Chores copy"]);
    const copy = (await client.listLists()).find(({ name }) => name === "Chores copy");
    await expect.poll(routerNavigations).toEqual([`/lists/${copy?.id}`]);
    expect(alerts()).toEqual([]);
  });

  test("asks before duplicating a list with files, and Cancel keeps it as it was", async () => {
    const { names } = await showWithFile();
    await openMenu();
    await menuOption("Duplicate").click();
    const question = asking("Duplicate Side project with its files?");
    await expect.element(question.getByText("The copied files use your storage.")).toBeVisible();
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect.element(question).not.toBeInTheDocument();
    expect(await names()).toEqual(["Side project"]);
    expect(routerNavigations()).toEqual([]);
  });

  test("duplicates a list with its files once confirmed", async () => {
    const { client, names } = await showWithFile();
    await openMenu();
    await menuOption("Duplicate").click();
    await asking("Duplicate Side project with its files?")
      .getByRole("button", { name: "Duplicate list" })
      .click();
    await expect.poll(names).toEqual(["Side project", "Side project copy"]);
    const copy = (await client.listLists()).find(({ name }) => name === "Side project copy");
    const { attachments } = await client.getList(copy?.id ?? "");
    expect(attachments.map(({ name }) => name)).toEqual(["brief.txt"]);
    await expect.poll(routerNavigations).toEqual([`/lists/${copy?.id}`]);
  });

  test("says why a copy failed under the list", async () => {
    const { client } = await show(list, {
      lists: [chores],
      limits: { ...limits, listsPerAccount: 1 },
    });
    await openMenu();
    await menuOption("Duplicate").click();
    await expect
      .element(
        page.getByText("You have as many lists as Tastik keeps. Delete one to make another."),
      )
      .toBeVisible();
    expect((await client.listLists()).map(({ name }) => name)).toEqual(["Chores"]);
    expect(routerNavigations()).toEqual([]);
  });

  test("asks before deleting, Cancel keeps the list, and Delete goes back to the lists", async () => {
    const { client } = await show(list, { lists: [chores] });
    const question = asking("Delete Chores?");
    await openMenu();
    await menuOption("Delete list").click();
    await expect
      .element(question.getByText("The list and everything in it are gone for good."))
      .toBeVisible();
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect.element(question).not.toBeInTheDocument();
    expect((await client.listLists()).map(({ name }) => name)).toEqual(["Chores"]);

    await openMenu();
    await menuOption("Delete list").click();
    await question.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(await client.listLists()).toEqual([]);
  });

  test("a lapsed subscriber's Duplicate and Delete open the paywall and change nothing", async () => {
    const { names } = await showWithFile({ lapsed: true });
    const paywallOpened = () => routerNavigations().filter((path) => path === "/subscribe");

    await openMenu();
    await menuOption("Duplicate").click();
    await asking("Duplicate Side project with its files?")
      .getByRole("button", { name: "Duplicate list" })
      .click();
    await expect.poll(paywallOpened).toEqual(["/subscribe"]);

    await openMenu();
    await menuOption("Delete list").click();
    await asking("Delete Side project?")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect.poll(paywallOpened).toEqual(["/subscribe", "/subscribe"]);

    expect(await names()).toEqual(["Side project"]);
    expect(routerNavigations()).toEqual(["/subscribe", "/subscribe"]);
    expect(page.getByRole("alert").elements()).toEqual([]);
  });
});
