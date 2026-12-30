import type { TastikSandbox } from "@tastik/client/sandbox";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { ItemDraft, ListMessage, ListReply } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { NewListScreen } from "./screen.tsx";

function draft(name: string, count: number | null = null): ItemDraft {
  return { name, kind: null, count, amount: null, stage: null };
}

const beach: ListReply = {
  list: {
    name: "Beach weekend",
    kind: "stepper",
    icon: "luggage",
    items: [draft("Towels"), draft("Swimsuits", 2)],
  },
  reply: "Here is a start. How many days?",
  suggestions: ["Two days", "A week"],
};
const longer: ListReply = {
  list: {
    name: "Beach week",
    kind: "stepper",
    icon: "luggage",
    items: [draft("Towels", 3), draft("Swimsuits", 4), draft("Book")],
  },
  reply: "I packed for seven days.",
  suggestions: [],
};

type LocalClient = TastikSandbox;

function record(local: LocalClient, sent: ListMessage[]) {
  const chatList = local.chatList.bind(local);
  local.chatList = (input, permission) => {
    sent.push(input);
    return chatList(input, permission);
  };
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const message = () => page.getByRole("textbox", { name: "Message" });

async function say(text: string) {
  await message().fill(text);
  await button("Send message").click();
}

describe("putting a list together in a chat on the phone", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  test("shows the list, changes it with an answer that was tapped, and saves it once asked", async () => {
    const sent: ListMessage[] = [];
    const { client, analytics } = await show(<NewListScreen />, {
      before: async (local) => {
        await local.ai.answer(beach, longer);
        record(local, sent);
      },
    });
    await say("Packing for a beach weekend");
    await expect.element(page.getByText("Here is a start. How many days?")).toBeVisible();
    await expect.element(page.getByLabelText("Swimsuits, 2")).toBeVisible();
    expect(button("Describe a list").query()).toBeNull();
    expect(await client.listLists()).toEqual([]);

    await button("A week").click();
    await expect.element(page.getByLabelText("Swimsuits, 4")).toBeVisible();
    await expect.element(page.getByText("Beach weekend, before the change")).toBeVisible();
    expect(page.getByLabelText("Swimsuits, 2").query()).toBeNull();
    expect(button("Two days").query()).toBeNull();
    expect(sent).toEqual([
      { message: "Packing for a beach weekend", soFar: undefined, replied: undefined },
      { message: "A week", soFar: beach.list, replied: beach.reply },
    ]);

    await button("Create list").click();
    await expect.poll(routerNavigations).toHaveLength(1);
    const [list] = await client.listLists();
    expect(routerNavigations()).toEqual([`/lists/${list?.id}`]);
    expect(list).toMatchObject({ name: "Beach week", kind: "stepper", itemCount: 3 });
    expect(analytics.read()).toEqual([
      { event: "ai_used", properties: { feature: "list_chat" } },
      { event: "ai_used", properties: { feature: "list_chat" } },
      { event: "list_created", properties: { kind: "stepper", created_via: "describe" } },
    ]);
  });

  test("shows what it is doing while it thinks, and takes no other message until then", async () => {
    let release: () => void = () => undefined;
    await show(<NewListScreen />, {
      before: async (local) => {
        await local.ai.answer(beach);
        release = local.holdNext("chatList");
      },
    });
    await button("Packing for a beach weekend").click();
    await expect
      .element(page.getByRole("progressbar", { name: "Making your list" }))
      .toBeInTheDocument();
    await expect.element(page.getByText("Thinking of the items")).toBeVisible();
    expect(button("Create list").query()).toBeNull();
    await message().fill("And a hat");
    await expect.element(button("Send message")).toBeDisabled();
    release();
    await expect.element(page.getByLabelText("Swimsuits, 2")).toBeVisible();
    await expect.element(message()).toHaveValue("And a hat");
  });

  test("answers without a list when the message holds none, and keeps the list there was", async () => {
    await show(<NewListScreen />, {
      before: async (local) =>
        await local.ai.answer(beach, {
          list: null,
          reply: "I only help with lists.",
          suggestions: [],
        }),
    });
    await say("Packing for a beach weekend");
    await expect.element(button("Create list")).toBeVisible();
    await say("What's the weather?");
    await expect.element(page.getByText("I only help with lists.")).toBeVisible();
    await expect.element(page.getByLabelText("Swimsuits, 2")).toBeVisible();
    await expect.element(button("Create list")).toBeVisible();
  });

  test("when the model fails, tries the same message again, or lets the list be named", async () => {
    const { client } = await show(<NewListScreen />);
    await say("Packing for a beach weekend");
    await expect
      .element(
        page.getByText(
          "AI features aren't available right now. Create the list by name, or try again later.",
        ),
      )
      .toBeVisible();
    await client.ai.answer(beach);
    await button("Try again").click();
    await expect.element(page.getByLabelText("Swimsuits, 2")).toBeVisible();

    await say("A week");
    await expect
      .element(page.getByText("I couldn't answer right now. The list above is still here."))
      .toBeVisible();
    await expect.element(button("Create list")).toBeVisible();
    expect(button("Name a list").query()).toBeNull();
  });

  test("a list that couldn't be saved stays, with the reason and another try", async () => {
    const { client } = await show(<NewListScreen />, {
      before: async (local) => {
        await local.ai.answer(beach);
        local.failNext("createDraftedList", new TypeError("offline"));
      },
    });
    await say("Packing for a beach weekend");
    await button("Create list").click();
    await expect.element(page.getByText("Something went wrong.")).toBeVisible();
    await button("Create list").click();
    await expect.poll(async () => (await client.listLists()).length).toBe(1);
  });
});
