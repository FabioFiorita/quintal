import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import type React from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";
import { ListsScreen } from "../lists/screen.tsx";
import { MembersScreen } from "./members.tsx";

describe("sharing a list on the phone", () => {
  const { show } = useTestScreen();
  const confirm = (name: string) =>
    page.getByRole("alertdialog").getByRole("button", { name, exact: true }).click();

  async function sharedByAna(invite = "bea@example.com") {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.createItem(list.id, { id: ana.newId(), name: "Lemons" });
    await ana.invite(list.id, { email: invite });
    return { world, ana, list };
  }

  test("explains a pending invitation after lapse", async () => {
    const { world, ana } = await sharedByAna();
    ana.lapse();
    const { client } = await show(<ListsScreen />, {
      world,
      locale: "en",
      account: "bea@example.com",
      name: "Bea",
    });
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect
      .element(page.getByText("You can accept this invitation when the owner subscribes again."))
      .toBeVisible();
    expect(await client.listLists()).toEqual([]);
    await page.getByRole("button", { name: "Decline Groceries" }).click();
    await expect
      .element(page.getByText("You can accept this invitation when the owner subscribes again."))
      .not.toBeInTheDocument();
    expect(await client.receivedInvitations()).toEqual([]);
  });

  test("the invited person accepts from their lists, and the list opens and shows as shared", async () => {
    const { world, ana, list } = await sharedByAna();
    await show(<ListsScreen />, { world, account: "bea@example.com", name: "Bea" });
    await expect.element(page.getByText("From Ana", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(page.getByRole("img", { name: "Shared", exact: true })).toBeVisible();
    await expect.poll(routerNavigations).toContain(`/lists/${list.id}`);
    await expect.element(page.getByText("0 of 1 done", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Invitations", { exact: true })).not.toBeInTheDocument();
    expect((await ana.getList(list.id)).members.map((member) => member.name)).toEqual([
      "Ana",
      "Bea",
    ]);
  });

  test("asks for a name once before accepting, then accepts", async () => {
    const { world, ana, list } = await sharedByAna();
    await show(<ListsScreen />, { world, account: "bea@example.com" });
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Bea");
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect
      .poll(async () => (await ana.getList(list.id)).members.map((member) => member.name))
      .toEqual(["Ana", "Bea"]);
  });

  type Client = ReturnType<typeof createLocalTastikClient>;
  type World = ReturnType<typeof createLocalTastikWorld>;

  async function shareGroceries(ana: Client, ...emails: string[]) {
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.createItem(list.id, { id: ana.newId(), name: "Lemons" });
    for (const email of emails) await ana.invite(list.id, { email });
    return list;
  }

  async function join(person: Client) {
    const [invitation] = await person.receivedInvitations();
    await person.acceptInvitation(invitation?.id ?? "");
  }

  test("an editor can duplicate the list, but not change its settings or delete it", async () => {
    const { world, list } = await sharedByAna();
    await show(<ListDetailScreen listId={list.id} />, {
      world,
      account: "bea@example.com",
      name: "Bea",
      before: join,
    });
    const option = (name: string) => page.getByRole("button", { name, exact: true });
    await option("More actions").click();
    await expect.element(option("Duplicate")).toBeVisible();
    expect(option("Edit list").query()).toBeNull();
    expect(option("Delete list").query()).toBeNull();
  });

  async function asAna(screen: (listId: string) => React.ReactNode) {
    const world: World = createLocalTastikWorld();
    const shown = { listId: "" };
    function Screen() {
      return screen(shown.listId);
    }
    const { analytics, client } = await show(<Screen />, {
      world,
      account: "ana@example.com",
      name: "Ana",
      before: async (ana) => {
        const list = await shareGroceries(ana, "cleo@example.com", "bea@example.com");
        await join(createLocalTastikClient({ world, account: "bea@example.com", name: "Bea" }));
        shown.listId = list.id;
      },
    });
    return { analytics, client, listId: shown.listId };
  }

  test("the owner invites, cancels an invitation and removes an editor", async () => {
    const { analytics, client, listId } = await asAna((id) => <MembersScreen listId={id} />);
    await expect.element(page.getByText("Ana (you)", { exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: "Email address" }).fill("not an email");
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    await expect.element(page.getByText("That email address doesn't look right.")).toBeVisible();
    await page.getByRole("textbox", { name: "Email address" }).fill("dan@example.com");
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    await expect.element(page.getByText("Invited dan@example.com.")).toBeVisible();
    await expect.element(page.getByText("dan@example.com", { exact: true })).toBeVisible();
    expect(analytics.read().filter(({ event }) => event === "invitation_sent")).toEqual([
      { event: "invitation_sent", properties: {} },
    ]);

    await page.getByRole("button", { name: "Cancel the invitation to cleo@example.com" }).click();
    await expect
      .element(page.getByText("cleo@example.com", { exact: true }))
      .not.toBeInTheDocument();

    await expect.element(page.getByText("Invited dan@example.com.")).toBeVisible();
    await page.getByRole("button", { name: "Cancel the invitation to dan@example.com" }).click();
    await expect.element(page.getByText("Invited dan@example.com.")).not.toBeInTheDocument();

    const bea = page.getByText("bea@example.com", { exact: true });
    await expect.element(bea).toBeVisible();
    await expect.element(page.getByText("Editor", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Remove Bea" }).click();
    await confirm("Remove");
    await expect.element(bea).not.toBeInTheDocument();
    expect((await client.getList(listId)).members.map((member) => member.name)).toEqual(["Ana"]);
  });
});
