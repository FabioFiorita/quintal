import { createLocalOldAppData } from "@quintal/import/device/local";
import { findOldTastik } from "../import/find.ts";
import { oldTastikPhones } from "../import/fixtures.ts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListsScreen } from "./screen.tsx";

const refreshControl = () => page.getByTestId("refresh-control");

async function pull() {
  await expect.element(refreshControl()).toBeInTheDocument();
  (refreshControl().element() as unknown as { pull: () => void }).pull();
}

describe("the lists screen on the phone", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    vi.restoreAllMocks();
    onlineManager.setOnline(true);
  });

  test("SHR-11: pulling down shows lists made elsewhere", async () => {
    const { client } = await show(<ListsScreen />, {
      lists: [{ name: "Groceries", kind: "simple" }],
    });
    await expect.element(page.getByText("Groceries")).toBeVisible();
    await client.createList({ id: crypto.randomUUID(), name: "Weekend", kind: "simple" });
    await pull();
    await expect.element(page.getByText("Weekend")).toBeVisible();
    await expect.element(refreshControl()).toHaveAttribute("data-refreshing", "false");
  });

  test("SHR-11: when the pull fails, or there's no connection, the lists on screen stay", async () => {
    const { client } = await show(<ListsScreen />, {
      lists: [{ name: "Groceries", kind: "simple" }],
    });
    await expect.element(page.getByText("Groceries")).toBeVisible();
    vi.spyOn(client, "listLists").mockRejectedValue(new Error("Network request failed"));
    await pull();
    await expect.element(refreshControl()).toHaveAttribute("data-refreshing", "false");
    await expect.element(page.getByText("Groceries")).toBeVisible();
    onlineManager.setOnline(false);
    await pull();
    await expect.element(refreshControl()).toHaveAttribute("data-refreshing", "false");
    await expect.element(page.getByText("Groceries")).toBeVisible();
  });

  test.each([
    ["en", "Choose lists", "Save"],
    ["pt-BR", "Escolher listas", "Salvar"],
  ] as const)(
    "a returning user can swap active lists without losing archived or premium lists in %s",
    async (locale, label, save) => {
      const { client } = await show(<ListsScreen />, {
        locale,
        subscribed: false,
        before: async (local) => {
          const found = await findOldTastik(createLocalOldAppData(oldTastikPhones.everyday).data, {
            now: new Date("2026-01-01T00:00:00Z"),
            untitled: { list: "Untitled list", item: "Untitled item" },
          });
          if (found.kind !== "ready") throw new Error("Expected v4 lists");
          await local.importV4Data(found.payload);
        },
      });
      const choose = page.getByRole("button", { name: label });
      await choose.click();
      const toggle = (name: string) => page.getByRole("switch", { name, exact: false });
      await expect.element(toggle("Groceries")).toBeChecked();
      await expect.element(toggle("Old ideas")).not.toBeChecked();
      await expect.element(toggle("Kitchen redo")).not.toBeInTheDocument();
      await toggle("Groceries").click();
      await toggle("Old ideas").click();
      await page.getByRole("button", { name: save }).click();
      const lists = await client.listLists();
      const ids = lists
        .filter((list) => ["Welcome to Tastik", "Old ideas"].includes(list.name))
        .map((list) => list.id);
      await expect
        .poll(async () => (await client.v4ActiveLists())?.listIds.toSorted())
        .toEqual(ids.toSorted());
      expect(lists).toHaveLength(6);
    },
  );

  test("shows a list's progress once it has items, and only its kind before", async () => {
    await show(<ListsScreen />, {
      lists: [
        { name: "Lisbon trip", kind: "simple", items: [{ name: "Passport", done: true }] },
        { name: "Trip costs", kind: "calculator" },
      ],
    });
    await expect.element(page.getByText("Simple", { exact: true })).toBeVisible();
    await expect.element(page.getByText("1 of 1 done", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Calculator", { exact: true })).toBeVisible();
    await expect.element(page.getByText("0 of 0 done")).not.toBeInTheDocument();
  });

  test("shows one completed item in Portuguese", async () => {
    await show(<ListsScreen />, {
      locale: "pt-BR",
      lists: [{ name: "Viagem", kind: "simple", items: [{ name: "Passaporte", done: true }] }],
    });
    await expect.element(page.getByText("Progresso: 1 de 1", { exact: true })).toBeVisible();
  });
});
