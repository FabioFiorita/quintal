import { isDone } from "@tastik/contracts";
import { listQueryOptions, listsQueryOptions } from "@tastik/client";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("sharing a list on a phone", () => {
  const { state, open } = useTestApp(320);
  const messages = () => page.getByRole("alert").filter({ hasText: /\S/ });
  const dialog = () => page.getByRole("dialog");
  const confirm = (name: string) =>
    page.getByRole("alertdialog").getByRole("button", { name, exact: true }).click();

  async function sharedByAna() {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.createItem(list.id, { id: ana.newId(), name: "Lemons" });
    const invitation = await ana.invite(list.id, { email: "bea@example.com" });
    return { world, ana, list, invitation };
  }

  async function openAsBea(world: ReturnType<typeof createLocalTastikWorld>) {
    open("/", { world, account: "bea@example.com", name: "Bea" });
    await expect.element(page.getByRole("heading", { name: "Invitations" })).toBeVisible();
  }

  test("the invited person accepts, and the list opens with the owner's items", async () => {
    const { world, ana, list } = await sharedByAna();
    await openAsBea(world);
    await expect.element(page.getByText("From Ana", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Accept Groceries" }).click();

    await expect.element(page.getByText("Added by Ana", { exact: true })).toBeVisible();
    expect((await ana.getList(list.id)).members.map((member) => member.name)).toEqual([
      "Ana",
      "Bea",
    ]);
    expect(document.documentElement.scrollWidth).toBe(320);

    await page.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Leave list" })).toBeVisible();
    expect(page.getByRole("menuitem", { name: "Edit list" }).query()).toBeNull();
    expect(page.getByRole("menuitem", { name: "Delete list" }).query()).toBeNull();
    await userEvent.keyboard("{Escape}");
    await page.getByRole("button", { name: "Members" }).click();
    await expect.element(dialog().getByText("Bea (you)", { exact: true })).toBeVisible();
    await expect.element(dialog().getByText("ana@example.com", { exact: true })).toBeVisible();
    await expect.element(dialog().getByText("Owner", { exact: true })).toBeVisible();
    await expect
      .element(dialog().getByRole("textbox", { name: "Email address" }))
      .not.toBeInTheDocument();

    await state.router.router.navigate({ to: "/" });
    await expect
      .element(page.getByRole("link", { name: "Groceries", exact: true }))
      .toHaveAccessibleDescription("Simple, Shared, 0 of 1 done");
    await expect
      .element(page.getByRole("heading", { name: "Invitations" }))
      .not.toBeInTheDocument();
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test("an invited person with no subscription and no lists of their own opens Lists, accepts and adds items for free", async () => {
    const { world, ana, list } = await sharedByAna();
    open("/", {
      world,
      account: "bea@example.com",
      name: "Bea",
      subscribed: false,
      onboardingLeftAt: {
        step: "save_list",
        answers: { lists_most: ["groceries"], shares_with: ["just_me"] },
      },
    });
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await page.getByRole("textbox", { name: "New item" }).fill("Eggs");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Eggs")).toBeVisible();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Groceries");
    expect(page.getByText("Your own lists are read-only until you subscribe.").query()).toBeNull();
    expect((await ana.getList(list.id)).items.map((item) => item.name)).toEqual(["Lemons", "Eggs"]);
  });

  test.each([
    ["en", "Accept Groceries", "You can accept this invitation when the owner subscribes again."],
    [
      "pt-BR",
      "Aceitar Groceries",
      "Você pode aceitar o convite quando quem criou a lista voltar a assinar.",
    ],
  ] as const)(
    "a lapsed owner's invitation stays pending in %s",
    async (locale, accept, message) => {
      const { world, ana } = await sharedByAna();
      ana.lapse();
      const bea = open("/", {
        world,
        account: "bea@example.com",
        name: "Bea",
        locale,
        subscribed: false,
      });
      await page.getByRole("button", { name: accept }).click();
      await expect.element(messages()).toHaveTextContent(message);
      expect(await bea.listLists()).toEqual([]);
    },
  );

  test("declining an invitation removes it without adding the list", async () => {
    const { world } = await sharedByAna();
    await openAsBea(world);
    await page.getByRole("button", { name: "Decline Groceries" }).click();
    await expect
      .element(page.getByRole("heading", { name: "Invitations" }))
      .not.toBeInTheDocument();
    expect(await state.client.listLists()).toEqual([]);
  });

  test("an editor leaves a list from its menu after asking, and the owner keeps it", async () => {
    const { world, ana, list } = await sharedByAna();
    await openAsBea(world);
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await state.router.router.navigate({ to: "/" });
    await page.getByRole("button", { name: "More for Groceries" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    await page.getByRole("menuitem", { name: "Leave list" }).click();
    await confirm("Leave list");
    await expect
      .element(page.getByRole("link", { name: "Groceries", exact: true }))
      .not.toBeInTheDocument();
    expect((await ana.getList(list.id)).members.map((member) => member.name)).toEqual(["Ana"]);
  });

  test("the owner gives their name once, invites, sees the invitation, and cancels it", async () => {
    const world = createLocalTastikWorld();
    createLocalTastikClient({ world, account: "bea@example.com", name: "Bea" });
    const client = open("/", {
      world,
      account: "ana@example.com",
      lists: [{ name: "Groceries", kind: "simple" }],
    });
    const [list] = await client.listLists();
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId: list!.id } });
    await page.getByRole("button", { name: "Share" }).click();
    await dialog().getByRole("textbox", { name: "Name" }).fill("Ana");
    await dialog().getByRole("button", { name: "Save and continue" }).click();

    const email = dialog().getByRole("textbox", { name: "Email address" });
    await email.fill("not an email");
    await dialog().getByRole("button", { name: "Invite" }).click();
    await expect
      .element(dialog().getByRole("alert"))
      .toHaveTextContent("That email address doesn't look right.");
    await email.fill("bea@example.com");
    await dialog().getByRole("button", { name: "Invite" }).click();
    await expect
      .element(dialog().getByRole("status"))
      .toHaveTextContent("Invited bea@example.com.");
    await expect.element(dialog().getByText("Waiting for an answer")).toBeVisible();
    await expect.element(email).toHaveValue("");
    expect(state.analytics.read().filter(({ event }) => event === "invitation_sent")).toEqual([
      { event: "invitation_sent", properties: {} },
    ]);

    const cancelBea = dialog().getByRole("button", {
      name: "Cancel the invitation to bea@example.com",
    });
    await cancelBea.click();
    await expect.element(dialog().getByText("Waiting for an answer")).not.toBeInTheDocument();
    await expect.poll(() => dialog().getByRole("status").element().textContent).toBe("");
    await email.fill("bea@example.com");
    await dialog().getByRole("button", { name: "Invite" }).click();
    await expect.element(cancelBea).toBeVisible();

    await email.fill("ana@example.com");
    await dialog().getByRole("button", { name: "Invite" }).click();
    await expect
      .element(dialog().getByRole("alert"))
      .toHaveTextContent("That person is already on this list.");

    await cancelBea.click();
    await expect.element(dialog().getByText("Waiting for an answer")).not.toBeInTheDocument();
    expect(await client.pendingInvitations(list!.id)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBe(320);
  });

  test("the owner removes an editor after asking, then stops sharing", async () => {
    const { world, invitation } = await sharedByAna();
    const bea = createLocalTastikClient({ world, account: "bea@example.com", name: "Bea" });
    await bea.acceptInvitation(invitation.id);
    const cy = createLocalTastikClient({ world, account: "cy@example.com", name: "Cy" });
    const client = open("/", { world, account: "dee@example.com", name: "Dee" });
    const own = await client.createList({ id: client.newId(), name: "Camping", kind: "simple" });
    await client.invite(own.id, { email: "cy@example.com" });
    await cy.acceptInvitation((await cy.receivedInvitations())[0]!.id);
    await client.invite(own.id, { email: "bea@example.com" });
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId: own.id } });

    await page.getByRole("button", { name: "Share" }).click();
    await dialog().getByRole("button", { name: "Remove Cy" }).click();
    await confirm("Remove");
    await expect.element(dialog().getByText("Cy", { exact: true })).not.toBeInTheDocument();
    expect(await cy.listLists()).toEqual([]);

    await dialog().getByRole("button", { name: "Stop sharing" }).click();
    await confirm("Stop sharing");
    await expect.element(dialog().getByText("Waiting for an answer")).not.toBeInTheDocument();
    await expect
      .element(dialog().getByRole("button", { name: "Stop sharing" }))
      .not.toBeInTheDocument();
    expect(await bea.receivedInvitations()).toEqual([]);
  });

  test("a removed guest opens Tastik on their lists and new invitations, not on the list they lost", async () => {
    const { world, ana, list, invitation } = await sharedByAna();
    let release = () => {};
    const bea = open("/", {
      world,
      account: "bea@example.com",
      name: "Bea",
      before: (client) => (release = client.holdNext("preferences")),
    });
    await bea.acceptInvitation(invitation.id);
    await bea.updatePreferences({ lastListId: list.id });
    const { queryClient } = state.router.router.options.context;
    const kept = await bea.getList(list.id);
    queryClient.setQueryData(listQueryOptions(bea, list.id).queryKey, kept);
    queryClient.setQueryData(listsQueryOptions(bea).queryKey, await bea.listLists());
    const me = kept.members.find(({ name }) => name === "Bea")!;
    await ana.removeCollaborator(list.id, me.id);
    const party = await ana.createList({ id: ana.newId(), name: "Party", kind: "simple" });
    await ana.invite(party.id, { email: "bea@example.com" });
    release();

    await expect.element(page.getByRole("button", { name: "Accept Party" })).toBeVisible();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Your lists");
    await expect.poll(async () => (await bea.preferences()).lastListId).toBeNull();
  });

  test("losing the list that is open forgets it as the one to reopen", async () => {
    const { world, ana, list } = await sharedByAna();
    await openAsBea(world);
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await expect.poll(async () => (await state.client.preferences()).lastListId).toBe(list.id);
    await ana.deleteList(list.id);
    await expect
      .element(page.getByRole("heading", { level: 1 }))
      .toHaveTextContent("You don't have this list anymore.");
    await expect.poll(async () => (await state.client.preferences()).lastListId).toBeNull();
  });

  test("a failed Stop sharing says so under its button on a wide window", async () => {
    await page.viewport(1280, 800);
    const client = open("/", { account: "ana@example.com", name: "Ana" });
    const list = await client.createList({ id: client.newId(), name: "Trip", kind: "simple" });
    await client.invite(list.id, { email: "bea@example.com" });
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId: list.id } });
    client.failNext("stopSharing", new Error("The connection dropped."));
    await page.getByRole("button", { name: "Share" }).click();
    const stop = dialog().getByRole("button", { name: "Stop sharing", exact: true }).first();
    await stop.click();
    await confirm("Stop sharing");
    const problem = dialog().getByRole("alert").filter({ hasText: "That didn't save. Try again." });
    await expect.element(problem).toBeVisible();
    expect(problem.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
      stop.element().getBoundingClientRect().bottom,
    );
  });

  test("a lapsed subscriber reads their own and shared lists, and sees new invitations, without the paywall or an error", async () => {
    const { world, ana, invitation } = await sharedByAna();
    let releaseSubscription = () => {};
    const bea = open("/", {
      world,
      account: "bea@example.com",
      name: "Bea",
      before: (client) => {
        releaseSubscription = client.holdNext("subscription");
      },
    });
    await bea.acceptInvitation(invitation.id);
    const camping = await bea.createList({ id: bea.newId(), name: "Camping", kind: "simple" });
    await bea.invite(camping.id, { email: "cy@example.com" });
    const party = await ana.createList({ id: ana.newId(), name: "Party", kind: "simple" });
    await ana.invite(party.id, { email: "bea@example.com" });
    bea.lapse();
    releaseSubscription();

    const heading = page.getByRole("heading", { level: 1 });
    await expect
      .element(page.getByText("Your own lists are read-only until you subscribe."))
      .toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Groceries", exact: true }))
      .toHaveAccessibleDescription("Simple, Shared, 0 of 1 done");
    await expect.element(heading).toHaveTextContent("Your lists");
    await expect.element(page.getByRole("button", { name: "Accept Party" })).toBeVisible();
    await expect.element(messages()).not.toBeInTheDocument();

    await page.getByRole("link", { name: "Groceries", exact: true }).click();
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await page.getByRole("button", { name: "Members" }).click();
    await expect.element(dialog().getByText("ana@example.com", { exact: true })).toBeVisible();
    await expect.element(dialog().getByText("Owner", { exact: true })).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await state.router.router.navigate({ to: "/lists/$listId", params: { listId: camping.id } });
    await page.getByRole("button", { name: "Share" }).click();
    await expect.element(dialog().getByText("Bea (you)", { exact: true })).toBeVisible();
    await expect.element(heading).toHaveTextContent("Camping");
    const cancel = dialog().getByRole("button", {
      name: "Cancel the invitation to cy@example.com",
    });
    await expect.element(cancel).toBeVisible();
    await cancel.click();
    await expect.element(cancel).not.toBeInTheDocument();
    expect(await bea.pendingInvitations(camping.id)).toEqual([]);
    await expect.element(messages()).not.toBeInTheDocument();
  });

  test.each([
    {
      locale: "en",
      newItem: "New item",
      readOnly: "This list is read-only until its owner subscribes again.",
    },
    {
      locale: "pt-BR",
      newItem: "Novo item",
      readOnly: "Esta lista fica só para leitura até quem a criou assinar de novo.",
    },
  ] as const)(
    "in $locale, an editor's change to a list whose owner lapsed says the list is read-only, without the paywall",
    async ({ locale, newItem, readOnly }) => {
      const { world, ana, list, invitation } = await sharedByAna();
      const bea = open("/", { world, account: "bea@example.com", name: "Bea", locale });
      await bea.acceptInvitation(invitation.id);
      ana.lapse();
      await state.router.router.navigate({ to: "/lists/$listId", params: { listId: list.id } });
      await expect.element(page.getByText("Lemons")).toBeVisible();

      await page.getByRole("checkbox", { name: "Lemons" }).click();
      await expect.element(messages()).toBeVisible();
      await expect.element(messages()).toHaveTextContent(readOnly);
      await page.getByRole("textbox", { name: newItem }).fill("Eggs");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Eggs", { exact: true })).not.toBeInTheDocument();
      await expect.element(messages()).toBeVisible();
      await expect.element(messages()).toHaveTextContent(readOnly);

      expect(state.router.router.state.location.pathname).toBe(`/lists/${list.id}`);
      expect((await ana.getList(list.id)).items.map((item) => [item.name, isDone(item)])).toEqual([
        ["Lemons", false],
      ]);
    },
  );

  test("the owner's own change to a shared list after their subscription lapsed opens the paywall", async () => {
    const world = createLocalTastikWorld();
    const ana = open("/", { world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.createItem(list.id, { id: ana.newId(), name: "Lemons" });
    const invitation = await ana.invite(list.id, { email: "bea@example.com" });
    const bea = createLocalTastikClient({ world, account: "bea@example.com", name: "Bea" });
    await bea.acceptInvitation(invitation.id);
    ana.lapse();
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId: list.id } });
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await page.getByRole("checkbox", { name: "Lemons" }).click();
    await expect
      .element(page.getByRole("heading", { level: 1 }))
      .toHaveTextContent("Subscribe to keep your lists");
    expect(
      page.getByText("This list is read-only until its owner subscribes again.").query(),
    ).toBeNull();
  });

  test("Shared with me and Shared by me show the right lists", async () => {
    const { world } = await sharedByAna();
    const client = open("/", {
      world,
      account: "bea@example.com",
      name: "Bea",
      lists: [
        { name: "Camping", kind: "simple" },
        { name: "Books", kind: "simple" },
      ],
    });
    const camping = (await client.listLists()).find((list) => list.name === "Camping")!;
    await client.invite(camping.id, { email: "ana@example.com" });
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await state.router.router.navigate({ to: "/" });
    const names = () =>
      [...document.querySelectorAll("main ul > li a")].map((link) =>
        link.getAttribute("aria-label"),
      );

    const show = async (view: string) => {
      await page.getByRole("button", { name: /^Sort lists:/ }).click();
      await page.getByRole("menuitemradio", { name: view }).click();
      await userEvent.keyboard("{Escape}");
    };
    await show("Shared with me");
    await expect.poll(names).toEqual(["Groceries"]);
    await show("Shared by me");
    await expect.poll(names).toEqual(["Camping"]);
  });
});

describe("the invitation's checks", () => {
  const { state, open } = useTestApp(1280);
  const words = {
    en: {
      share: "Share",
      title: "People on this list",
      email: "Email address",
      invite: "Invite",
      refused: "That email address doesn't look right.",
    },
    "pt-BR": {
      share: "Compartilhar",
      title: "Pessoas nesta lista",
      email: "E-mail",
      invite: "Convidar",
      refused: "Esse e-mail não parece certo.",
    },
  } as const;

  test.each(["en", "pt-BR"] as const)(
    "refuses an address that isn't an email on the field, and clears the reason once typed, in %s",
    async (locale) => {
      const w = words[locale];
      const client = open("/", {
        locale,
        name: "Ana",
        lists: [{ name: "Groceries", kind: "simple" }],
      });
      const [list] = await client.listLists();
      await state.router.router.navigate({ to: "/lists/$listId", params: { listId: list!.id } });
      await page.getByRole("button", { name: w.share }).click();
      const dialog = page.getByRole("dialog", { name: w.title });
      const email = dialog.getByRole("textbox", { name: w.email });
      await email.fill("not an email");
      await dialog.getByRole("button", { name: w.invite }).click();
      await expect.element(dialog.getByRole("alert")).toHaveTextContent(w.refused);
      await expect.element(email).toHaveAttribute("aria-invalid", "true");
      await expect.element(email).toHaveAccessibleDescription(expect.stringContaining(w.refused));
      expect(await client.pendingInvitations(list!.id)).toEqual([]);

      await email.fill("bea@example.com");
      await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();
      await expect.element(email).not.toHaveAttribute("aria-invalid");
    },
  );
});
