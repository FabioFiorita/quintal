import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("offline at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const home = width >= 768 ? "/account" : "/";

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  test("says it's offline, and waits calmly for a list this device never opened", async () => {
    open(home, { lists: [{ name: "Trip", kind: "simple", items: [{ name: "Passport" }] }] });
    await expect.element(page.getByRole("link", { name: "Trip" })).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(
        page.getByText(
          "You're offline. Ticks, steps and new items are kept and sent when you're back.",
        ),
      )
      .toBeVisible();
    await page.getByRole("link", { name: "Trip" }).click();
    await expect
      .element(
        page.getByText("This isn't saved on this device yet. It opens when you're back online."),
      )
      .toBeVisible();
    onlineManager.setOnline(true);
    await expect.element(page.getByRole("button", { name: "Edit Passport" })).toBeVisible();
    await expect
      .element(page.getByText("You're offline.", { exact: false }))
      .not.toBeInTheDocument();
  });

  test("says a change that can't wait needs a connection", async () => {
    const client = open(home, { lists: [{ name: "Trip", kind: "simple" }] });
    await page.getByRole("link", { name: "Trip" }).click();
    await expect.element(page.getByText("Nothing here yet", { exact: false })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await page.getByRole("textbox", { name: "List name" }).fill("Holiday");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.element(page.getByText("This change needs a connection.")).toBeVisible();
    expect((await client.listLists()).map((list) => list.name)).toEqual(["Trip"]);
  });

  test("speaks Brazilian Portuguese", async () => {
    open(home, { locale: "pt-BR", lists: [{ name: "Viagem", kind: "simple" }] });
    await expect.element(page.getByRole("link", { name: "Viagem" })).toBeVisible();
    onlineManager.setOnline(false);
    await expect.element(page.getByText("Você está offline.", { exact: false })).toBeVisible();
  });
});
