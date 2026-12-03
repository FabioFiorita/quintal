import { TastikApiError } from "@tastik/client";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { dropConnection, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("the lists screen at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const name = () => page.getByRole("textbox", { name: "List name" });
  const create = () => page.getByRole("button", { name: "Create list" });

  test("shows each list with its kind and progress", async () => {
    open("/", {
      lists: [
        {
          name: "Lisbon trip",
          kind: "simple",
          items: [{ name: "Passport", done: true }, { name: "Charger" }],
        },
        { name: "Trip costs", kind: "calculator" },
      ],
    });
    await expect
      .element(page.getByRole("link", { name: "Lisbon trip Simple · 1 of 2 done" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Trip costs Calculator · 0 of 0 done" }))
      .toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("shows loading while the lists are on their way", async () => {
    let release = () => {};
    open("/", { before: (client) => (release = client.holdNext("listLists")) });
    await expect.element(page.getByText("Loading your lists…")).toBeVisible();
    release();
    await expect.element(page.getByText("No lists yet. Make your first one below.")).toBeVisible();
  });

  test("shows a load failure that recovers when retried", async () => {
    open("/", { before: (client) => client.failNext("listLists", new Error("Offline")) });
    await expect.element(page.getByText("Your lists didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("No lists yet. Make your first one below.")).toBeVisible();
  });

  test("keeps the lists on screen when the connection drops while they refresh", async () => {
    const client = open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await page.getByRole("link", { name: /Packing/ }).click();
    await expect.element(heading()).toHaveTextContent("Packing");
    const connection = dropConnection(client, ["listLists"]);
    await page.getByRole("link", { name: /Your lists/ }).click();
    await expect.poll(() => connection.failures("listLists")).toBeGreaterThan(0);
    await expect.element(heading()).toHaveTextContent("Your lists");
    await expect.element(page.getByRole("link", { name: /Packing/ })).toBeVisible();
    await expect.element(page.getByText("Your lists didn't load.")).not.toBeInTheDocument();
  });

  test("creates a list of the chosen kind and opens it", async () => {
    open("/");
    await name().fill("Kitchen");
    await page.getByRole("radio", { name: "Kanban" }).click();
    await create().click();
    await expect.element(heading()).toHaveTextContent("Kitchen");
    await expect.element(page.getByText("Kanban · 0 of 0 done")).toBeVisible();
    expect(state.analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
      { event: "list_created", properties: { kind: "kanban" } },
      { event: "screen_viewed", properties: { screen: "list", locale: "en" } },
    ]);
  });

  test("asks for a name before creating a list", async () => {
    open("/");
    await name().fill("   ");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Give it a name, up to 120 characters.");
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("explains when there are as many lists as Tastik keeps", async () => {
    const client = open("/");
    client.failNext("createList", new TastikApiError(409, { error: "list_limit_reached" }));
    await name().fill("One more");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You have as many lists as Tastik keeps. Delete one to make another.");
  });

  test("speaks Brazilian Portuguese", async () => {
    open("/", { locale: "pt-BR", lists: [{ name: "Mercado", kind: "stepper" }] });
    await expect.element(heading()).toHaveTextContent("Suas listas");
    await expect
      .element(page.getByRole("link", { name: "Mercado Contador · 0 de 0 feitos" }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Criar lista" })).toBeVisible();
  });
});
