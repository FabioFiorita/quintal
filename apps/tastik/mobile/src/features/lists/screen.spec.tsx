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
