import { listQueryOptions } from "@tastik/client";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { dropConnection, useTestApp } from "../../testing.tsx";

describe("offline", () => {
  const { state, open } = useTestApp(320);

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  test("says it's offline, and waits calmly for a list this device never opened", async () => {
    open("/", { lists: [{ name: "Trip", kind: "simple", items: [{ name: "Passport" }] }] });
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

  test("opens the last list from this device when its reload fails", async () => {
    let release = () => {};
    const client = open("/", {
      lists: [{ name: "Trip", kind: "simple", items: [{ name: "Passport" }] }],
      before: (local) => (release = local.holdNext("preferences")),
    });
    const { queryClient } = state.router.router.options.context;
    const [trip] = await client.listLists();
    const list = listQueryOptions(client, trip!.id);
    queryClient.setQueryData(list.queryKey, await client.getList(trip!.id));
    await client.updatePreferences({ lastListId: trip!.id });
    const connection = dropConnection(client, ["getList"]);
    release();
    await expect.element(page.getByRole("button", { name: "Edit Passport" })).toBeVisible();
    expect(connection.failures("getList")).toBeGreaterThan(0);
  });

  test("says a change that can't wait needs a connection", async () => {
    const client = open("/", { lists: [{ name: "Trip", kind: "simple" }] });
    await page.getByRole("link", { name: "Trip" }).click();
    await expect.element(page.getByText("Nothing here yet", { exact: false })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Edit list" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Holiday");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.element(page.getByText("This change needs a connection.")).toBeVisible();
    expect((await client.listLists()).map((list) => list.name)).toEqual(["Trip"]);
  });
});
