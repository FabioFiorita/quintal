import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { useList } from "@tastik/client";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import type React from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import DisplayNameRoute from "../../app/account/name.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListMenu } from "../list/list-menu.tsx";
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

  test.each([
    ["en", "Accept Groceries", "You can accept this invitation when the owner subscribes again."],
    [
      "pt-BR",
      "Aceitar Groceries",
      "Você pode aceitar o convite quando quem criou a lista voltar a assinar.",
    ],
  ] as const)(
    "explains a pending invitation after lapse in %s",
    async (locale, accept, message) => {
      const { world, ana } = await sharedByAna();
      ana.lapse();
      const { client } = await show(<ListsScreen />, {
        world,
        locale,
        account: "bea@example.com",
        name: "Bea",
      });
      await page.getByRole("button", { name: accept }).click();
      await expect.element(page.getByText(message)).toBeVisible();
      expect(await client.listLists()).toEqual([]);
      await page
        .getByRole("button", { name: locale === "en" ? "Decline Groceries" : "Recusar Groceries" })
        .click();
      await expect.element(page.getByText(message)).not.toBeInTheDocument();
      expect(await client.receivedInvitations()).toEqual([]);
    },
  );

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

  test("declining removes the invitation without adding the list", async () => {
    const { world } = await sharedByAna();
    const { client } = await show(<ListsScreen />, {
      world,
      account: "bea@example.com",
      name: "Bea",
    });
    await page.getByRole("button", { name: "Decline Groceries" }).click();
    await expect.element(page.getByText("Invitations", { exact: true })).not.toBeInTheDocument();
    expect(await client.listLists()).toEqual([]);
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

  async function asBea(
    screen: (listId: string) => React.ReactNode,
    ready?: (bea: Client) => Promise<void>,
  ) {
    const { world, list } = await sharedByAna();
    const shown = { listId: "" };
    function Screen() {
      return screen(shown.listId);
    }
    const { client } = await show(<Screen />, {
      world,
      account: "bea@example.com",
      name: "Bea",
      before: async (bea) => {
        await join(bea);
        shown.listId = list.id;
        await ready?.(bea);
      },
    });
    return { world, list, client };
  }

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

  test("splits lists shared with you from lists you share", async () => {
    await asBea(
      () => <ListsScreen />,
      async (bea) => {
        await bea.createList({ id: bea.newId(), name: "Chores", kind: "simple" });
      },
    );
    await expect.element(page.getByText("Chores", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Shared with me" }).click();
    await expect.element(page.getByText("Groceries", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Chores", { exact: true })).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Shared by me" }).click();
    await expect.element(page.getByText("You haven't shared a list yet.")).toBeVisible();
  });

  test("an editor sees who added an item", async () => {
    await asBea((listId) => <ListDetailScreen listId={listId} />);
    await expect.element(page.getByText("Added by Ana", { exact: true })).toBeVisible();
  });

  test("an editor's list menu offers Members, tags and Duplicate, not the owner's settings or Delete", async () => {
    await asBea((listId) => <EditorMenu listId={listId} />);
    await expect.element(page.getByRole("button", { name: "Members" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Manage tags" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Duplicate", exact: true }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Edit list" })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Delete list" })).not.toBeInTheDocument();
  });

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

  test("an editor leaves after asking", async () => {
    const { client } = await asBea((listId) => <MembersScreen listId={listId} />);
    await expect.element(page.getByText("Bea (you)", { exact: true })).toBeVisible();
    await expect
      .element(page.getByRole("textbox", { name: "Email address" }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: "Leave list" }).click();
    await confirm("Leave list");
    await expect.poll(() => client.listLists()).toEqual([]);
  });

  test("the owner stops sharing after asking", async () => {
    const { client, listId } = await asAna((id) => <MembersScreen listId={id} />);
    await page.getByRole("button", { name: "Stop sharing" }).click();
    await confirm("Stop sharing");
    await expect.poll(async () => (await client.getList(listId)).shared).toBe(false);
  });

  test("Your name saves the name and goes back to Sign-in and security", async () => {
    const { client } = await show(<DisplayNameRoute />, { account: "bea@example.com" });
    await page.getByRole("textbox", { name: "Name" }).fill("Bea");
    expect(page.getByText("Save name").query()).toBeNull();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(() => routerNavigations()).toEqual(["back"]);
    expect((await client.session())?.account.name).toBe("Bea");
  });

  test("saving an empty name says a name is needed instead of a failed save", async () => {
    const { client } = await show(<DisplayNameRoute />, { account: "bea@example.com" });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.element(page.getByText("Use a name with 1 to 60 characters.")).toBeVisible();
    expect(page.getByText("That didn't save. Try again.").query()).toBeNull();
    expect(routerNavigations()).toEqual([]);
    expect((await client.session())?.account.name).toBe("");
  });
});

function EditorMenu({ listId }: { listId: string }) {
  const list = useList(listId);
  if (!list.data) return null;
  return (
    <ListMenu
      detail={list.data}
      open
      onClose={() => {}}
      onSelect={() => {}}
      onProblem={() => {}}
      onDeleting={() => {}}
    />
  );
}
