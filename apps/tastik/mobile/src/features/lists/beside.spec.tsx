import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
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
});
