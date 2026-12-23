import { TastikApiError } from "@tastik/client";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import HomeRoute from "../../app/index.tsx";
import ListRoute from "../../app/lists/[listId]/index.tsx";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";
import { ListsBeside } from "./beside.tsx";

function OpenList() {
  return (
    <FirstList
      screen={(listId) => (
        <ListsBeside openListId={listId}>
          <ListDetailScreen listId={listId} />
        </ListsBeside>
      )}
    />
  );
}

const lists = [
  { name: "Groceries", kind: "simple" as const, items: [{ name: "Lemons" }] },
  { name: "Lisbon trip", kind: "simple" as const, items: [{ name: "Passport" }] },
];

describe("an open list on a wide screen", () => {
  const { show } = useTestScreen();

  test("shows the lists beside it, and choosing another opens that one in its place", async () => {
    await page.viewport(1280, 800);
    await show(<ListRoute />, {
      lists,
      before: async (local) => {
        const groceries = (await local.listLists()).find((list) => list.name === "Groceries");
        setRouterHistory({ params: { listId: groceries?.id ?? "" } });
      },
    });
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Open Groceries" }))
      .toHaveAttribute("aria-selected", "true");
    const trip = page.getByRole("button", { name: "Open Lisbon trip" });
    await page.getByPlaceholder("Add an item").click();
    expect(page.getByTestId("list").filter({ has: trip }).element()).toHaveAttribute(
      "data-keyboard-taps",
      "handled",
    );
    await trip.click();
    await expect.element(page.getByText("Passport")).toBeVisible();
    await expect.element(page.getByText("Lemons")).not.toBeInTheDocument();
    await expect.element(trip).toHaveAttribute("aria-selected", "true");
    expect(routerNavigations()).toEqual([]);
  });

  test("keeps the phone layout on a phone, on a large phone turned sideways and in narrow split-screen", async () => {
    await show(<OpenList />, { lists });
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Open Lisbon trip" }))
      .not.toBeInTheDocument();

    await page.viewport(1280, 800);
    await expect.element(page.getByRole("button", { name: "Open Lisbon trip" })).toBeVisible();

    await page.viewport(600, 800);
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Open Lisbon trip" }))
      .not.toBeInTheDocument();

    await page.viewport(932, 430);
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Open Lisbon trip" }))
      .not.toBeInTheDocument();
  });

  test("keeps what you were typing when split-screen crosses the wide line", async () => {
    await page.viewport(600, 800);
    await show(<OpenList />, { lists });
    await page.getByPlaceholder("Add an item").fill("Basil");

    await page.viewport(1280, 800);
    await expect.element(page.getByRole("button", { name: "Open Lisbon trip" })).toBeVisible();
    await expect.element(page.getByPlaceholder("Add an item")).toHaveValue("Basil");

    await page.viewport(600, 800);
    await expect
      .element(page.getByRole("button", { name: "Open Lisbon trip" }))
      .not.toBeInTheDocument();
    await expect.element(page.getByPlaceholder("Add an item")).toHaveValue("Basil");
  });

  const showRoute = (width: number, height: number) =>
    page.viewport(width, height).then(() =>
      show(<ListRoute />, {
        lists,
        before: async (local) => {
          const groceries = (await local.listLists()).find((list) => list.name === "Groceries");
          setRouterHistory({ params: { listId: groceries?.id ?? "" } });
        },
      }),
    );
  const sidebarButton = () => page.getByRole("button", { name: "Show or hide your lists" });
  const trip = () => page.getByRole("button", { name: "Open Lisbon trip" });

  test("the sidebar can be hidden to give the list the whole screen, and brought back", async () => {
    await showRoute(1280, 800);
    await expect.element(trip()).toBeVisible();
    await sidebarButton().click();
    await expect.element(trip()).not.toBeInTheDocument();
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await sidebarButton().click();
    await expect.element(trip()).toBeVisible();
  });

  test("upright, the lists wait behind their button and leave once one is chosen", async () => {
    await showRoute(834, 1210);
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await expect.element(trip()).not.toBeInTheDocument();
    await sidebarButton().click();
    await trip().click();
    await expect.element(page.getByText("Passport")).toBeVisible();
    await expect.element(trip()).not.toBeInTheDocument();
  });

  test("searching beside a list keeps the box in place while typing and opens the item found", async () => {
    await showRoute(1280, 800);
    const box = page.getByPlaceholder("Search everything");
    await box.click();
    await userEvent.keyboard("passport");
    await expect.element(box).toHaveValue("passport");
    await page.getByRole("button", { name: "Open Passport" }).click();
    await expect.element(page.getByRole("heading", { name: "Lisbon trip" })).toBeVisible();
    expect(routerNavigations().at(-1)).toMatch(/^\/lists\/[^/]+\/items\/[^/]+$/);
  });

  test("choosing a tag of the open list in the search filters it every time, and keeps what is typed", async () => {
    await page.viewport(1280, 800);
    await show(<ListRoute />, {
      lists,
      before: async (local) => {
        const groceries = (await local.listLists()).find((list) => list.name === "Groceries");
        const listId = groceries?.id ?? "";
        const tag = await local.createTag(listId, { id: crypto.randomUUID(), name: "Bakery" });
        await local.createItem(listId, { id: crypto.randomUUID(), name: "Bread", tagId: tag.id });
        setRouterHistory({ params: { listId } });
      },
    });
    const lemons = page.getByText("Lemons");
    const typed = page.getByPlaceholder("Add an item");
    await expect.element(lemons).toBeVisible();
    await typed.fill("Basil");
    await page.getByPlaceholder("Search everything").click();
    await userEvent.keyboard("bakery");
    const bakery = page.getByRole("button", { name: "Open Bakery" });
    await bakery.click();
    await expect.element(lemons).not.toBeInTheDocument();
    await expect.element(page.getByText("Bread")).toBeVisible();
    await expect.element(typed).toHaveValue("Basil");
    await page.getByLabelText("All items", { exact: true }).click();
    await expect.element(lemons).toBeVisible();
    await bakery.click();
    await expect.element(lemons).not.toBeInTheDocument();
  });

  test("deleting the open list goes straight to the next one", async () => {
    await page.viewport(1280, 800);
    const { client } = await show(<ListRoute />, {
      lists,
      before: async (local) => {
        const groceries = (await local.listLists()).find((list) => list.name === "Groceries");
        setRouterHistory({ params: { listId: groceries?.id ?? "" } });
      },
    });
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Delete list" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect.poll(async () => (await client.listLists()).length).toBe(1);
    const [trip] = await client.listLists();
    await expect.poll(routerNavigations).toEqual([`/lists/${trip?.id}`]);
  });

  test("a list that is gone leads to the next one, not back to itself", async () => {
    await page.viewport(1280, 800);
    const { client } = await show(<ListRoute />, {
      lists,
      before: async (local) => {
        const groceries = (await local.listLists()).find((list) => list.name === "Groceries");
        const listId = groceries?.id ?? "";
        const getList = local.getList.bind(local);
        local.getList = (id) =>
          id === listId
            ? Promise.reject(new TastikApiError(404, { error: "list_not_found" }))
            : getList(id);
        setRouterHistory({ params: { listId } });
      },
    });
    await expect.element(page.getByText("You don't have this list anymore.")).toBeVisible();
    await page.getByRole("button", { name: "Back to your lists" }).click();
    const trip = (await client.listLists()).find((list) => list.name === "Lisbon trip");
    await expect.poll(routerNavigations).toEqual([`/lists/${trip?.id}`]);
  });

  test("starting on a wide screen opens a list straight away", async () => {
    await page.viewport(1280, 800);
    const { client } = await show(<HomeRoute />, { lists });
    const first = (await client.listLists()).map((list) => `/lists/${list.id}`);
    await expect.poll(() => routerNavigations().length).toBe(1);
    expect(first).toContain(routerNavigations()[0]);
  });

  test("with no lists yet, a wide screen offers a new one", async () => {
    await page.viewport(1280, 800);
    await show(<HomeRoute />, { lists: [] });
    await expect.element(page.getByRole("heading", { name: "Your lists" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "New list" }).last()).toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });

  test("a board shows its stages side by side, each in a list of its own", async () => {
    await page.viewport(1280, 800);
    const board = [
      { name: "Kitchen", kind: "kanban" as const, items: [{ name: "Paint the ceiling" }] },
    ];
    await show(
      <FirstList
        screen={(listId) => (
          <ListsBeside openListId={listId}>
            <ListDetailScreen listId={listId} />
          </ListsBeside>
        )}
      />,
      { lists: board },
    );
    await expect.element(page.getByText("Paint the ceiling")).toBeVisible();
    await expect.poll(() => page.getByTestId("reorderable").elements().length).toBe(3);
    await page.viewport(600, 800);
    await expect.poll(() => page.getByTestId("reorderable").elements().length).toBe(1);
  });
});
