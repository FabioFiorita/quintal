import { TastikApiError } from "@tastik/client";
import type { createLocalTastikClient } from "@tastik/client/local";
import type { ItemDraft, ListMessage, ListReply } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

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
const limitReached = new TastikApiError(429, {
  error: "ai_limit_reached",
  resetsAt: "2027-01-01T00:00:00.000Z",
});

type LocalClient = ReturnType<typeof createLocalTastikClient>;

function record(local: LocalClient, sent: ListMessage[]) {
  const chatList = local.chatList.bind(local);
  local.chatList = (input) => {
    sent.push(input);
    return chatList(input);
  };
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const message = () => page.getByRole("textbox", { name: "Message" });
const heading = () => page.getByRole("heading", { level: 1 });
const listCard = (name: string) => page.getByRole("region", { name });

async function openChat() {
  await button("New list").first().click();
  await expect.element(message()).toBeVisible();
}

async function say(text: string) {
  await message().fill(text);
  await userEvent.keyboard("{Enter}");
}

describe.each([1280, 320])("putting a list together in a chat at %i pixels", (width) => {
  const { state, open } = useTestApp(width);

  test("shows the list, changes it with an answer that was tapped, and saves it once asked", async () => {
    const sent: ListMessage[] = [];
    const client = open("/", {
      before: (local) => {
        local.ai.answer(beach, longer);
        record(local, sent);
      },
    });
    await openChat();
    await say("Packing for a beach weekend");
    await expect.element(page.getByText("Here is a start. How many days?")).toBeVisible();
    await expect.element(listCard("Beach weekend").getByText("Swimsuits")).toBeVisible();
    expect(await client.listLists()).toEqual([]);

    await button("A week").click();
    await expect.element(listCard("Beach week").getByText("Book")).toBeVisible();
    await expect.element(page.getByText("Beach weekend, before the change")).toBeInTheDocument();
    expect(sent).toEqual([
      { message: "Packing for a beach weekend", soFar: undefined, replied: undefined },
      { message: "A week", soFar: beach.list, replied: beach.reply },
    ]);
    await expect.element(page.getByText("I packed for seven days.")).toBeInViewport({ ratio: 1 });
    expect(document.documentElement.scrollWidth).toBe(width);

    await button("Create list").click();
    await expect.element(heading()).toHaveTextContent("Beach week");
    expect(await client.listLists()).toMatchObject([
      { name: "Beach week", kind: "stepper", icon: "luggage", itemCount: 3 },
    ]);
    expect(state.analytics.read()).toContainEqual({
      event: "list_created",
      properties: { kind: "stepper" },
    });
  });

  test("a click outside keeps the chat and its list", async () => {
    open("/", { before: (local) => local.ai.answer(beach, longer) });
    await openChat();
    await say("Packing for a beach weekend");
    await expect.element(listCard("Beach weekend")).toBeVisible();
    await userEvent.click(document.body, { position: { x: 2, y: 2 }, force: true });
    await say("A week");
    await expect.element(listCard("Beach week").getByText("Book")).toBeVisible();
  });

  test("Close asks before losing the list made so far, then starts over", async () => {
    open("/", { before: (local) => local.ai.answer(beach, longer) });
    await openChat();
    await say("Packing for a beach weekend");
    await expect.element(listCard("Beach weekend")).toBeVisible();
    const close = () => page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await close();
    await button("Keep editing").click();
    await expect.element(listCard("Beach weekend")).toBeVisible();
    await close();
    await button("Discard").click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await openChat();
    await expect.element(listCard("Beach weekend")).not.toBeInTheDocument();
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });

  test("a double click on an example asks once", async () => {
    const sent: ListMessage[] = [];
    open("/", {
      before: (local) => {
        local.ai.answer(beach, longer);
        record(local, sent);
      },
    });
    await openChat();
    const example = button("Barbecue for 8 people").element();
    for (const _ of [1, 2]) example.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.element(page.getByText("Here is a start. How many days?")).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test("shows what it is doing while it thinks, and takes no other message until then", async () => {
    const sent: ListMessage[] = [];
    let release: () => void = () => undefined;
    open("/", {
      before: (local) => {
        local.ai.answer(beach);
        release = local.holdNext("chatList");
        record(local, sent);
      },
    });
    await openChat();
    await button("Packing for a beach weekend").click();
    await expect
      .element(page.getByRole("progressbar", { name: "Making your list" }))
      .toBeInTheDocument();
    await expect.element(message()).toHaveAttribute("readonly");
    await userEvent.keyboard("{Enter}");
    release();
    await expect.element(listCard("Beach weekend")).toBeVisible();
    expect(sent).toHaveLength(1);
  });
});

describe("when the list chat can't go on", () => {
  const { state, open } = useTestApp(320);

  test("tries the same message again, and keeps the list when a later message fails", async () => {
    const client = open("/");
    await openChat();
    await say("Packing for a beach weekend");
    await expect
      .element(
        page.getByText(
          "AI features aren't available right now. Create the list by name, or try again later.",
        ),
      )
      .toBeVisible();
    client.ai.answer(beach);
    await button("Try again").click();
    await expect.element(listCard("Beach weekend")).toBeVisible();
    await say("A week");
    await expect
      .element(page.getByText("I couldn’t answer right now. The list above is still here."))
      .toBeVisible();
    await expect.element(button("Create list")).toBeVisible();
  });

  test("names the day the monthly limit resets, and goes on by name", async () => {
    open("/", { before: (local) => local.failNext("chatList", limitReached) });
    await openChat();
    await say("Packing for a beach weekend");
    await expect
      .element(page.getByText("You've reached this month's limit. It resets on January 1."))
      .toBeVisible();
    await button("Name a list").click();
    await expect.element(page.getByRole("textbox", { name: "Name", exact: true })).toBeVisible();
  });

  test("puts what was said in the field to check, and sends it only when asked", async () => {
    const sent: ListMessage[] = [];
    open("/", {
      before: (local) => {
        local.ai.answer(beach);
        record(local, sent);
      },
      speech: { reply: { transcript: "for a beach weekend" } },
    });
    await openChat();
    await message().fill("Packing");
    await button("Dictate").click();
    await expect.element(message()).toHaveValue("Packing for a beach weekend");
    expect(sent).toEqual([]);
    await button("Send message").click();
    await expect.element(listCard("Beach weekend")).toBeVisible();
  });

  test("stops listening on Name it and when the dialog closes", async () => {
    open("/");
    const heard = () => state.speech.read().map(({ call }) => call);
    await openChat();
    await button("Dictate").click();
    await expect.element(message()).toHaveAttribute("placeholder", "Listening…");
    await button("Name it").click();
    await expect.poll(heard).toEqual(["listen", "cancel"]);
    await button("Describe it").click();
    await button("Dictate").click();
    await expect.element(message()).toHaveAttribute("placeholder", "Listening…");
    await userEvent.keyboard("{Escape}");
    await expect.element(message()).not.toBeInTheDocument();
    await expect.poll(heard).toEqual(["listen", "cancel", "listen", "cancel"]);
  });

  test("says plainly when the microphone isn't allowed", async () => {
    open("/", { speech: { reply: { error: "permission_denied" } } });
    await openChat();
    await button("Dictate").click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Allow the microphone to dictate.");
    await message().fill("Packing");
    expect(page.getByRole("alert").query()).toBeNull();
  });
});
