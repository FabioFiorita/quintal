import type { ListSeed, TastikSandbox } from "@tastik/client/sandbox";
import type { ItemDraft, SmartAddDraft } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

type LocalClient = TastikSandbox;

function draft(name: string): ItemDraft {
  return { name, kind: null, count: null, amount: null, stage: null };
}

function smartDraft(name: string): SmartAddDraft {
  return { ...draft(name), notes: null, url: null, tag: null };
}

const groceries: ListSeed = { name: "Groceries", kind: "simple", items: [{ name: "Bread" }] };
const beachWeekend = {
  name: "Beach weekend",
  kind: "simple",
  icon: "luggage",
  items: ["Sunscreen", "Towels", "Swimsuit", "Flip-flops"].map(draft),
};
const notAllowed = { enabled: true, consented: false };

function countAiRequests(local: LocalClient, sent: string[]) {
  const smartAddItems = local.smartAddItems.bind(local);
  const chatList = local.chatList.bind(local);
  local.smartAddItems = (listId, input, permission) => {
    sent.push(`smart add: ${input.note}`);
    return smartAddItems(listId, input, permission);
  };
  local.chatList = (input, permission) => {
    sent.push(`chat: ${input.message}`);
    return chatList(input, permission);
  };
}

describe("asking before AI features send anything", () => {
  const { state, open } = useTestApp(1280);
  const t = translator("en");
  const question = () => page.getByRole("alertdialog", { name: t("aiConsent.title") });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const quickAdd = () => page.getByRole("textbox", { name: t("try.newItem") });

  async function openGroceries(before: (local: LocalClient) => unknown, choice = notAllowed) {
    const client = await open("/", { lists: [groceries], locale: "en", before, aiChoice: choice });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    return { client, listId: summary?.id ?? "" };
  }

  test("Smart Add says a third-party AI service gets the data, sends nothing on Not now, goes ahead on Allow and doesn't ask again", async () => {
    const sent: string[] = [];
    const { client, listId } = await openGroceries(async (local) => {
      countAiRequests(local, sent);
      await local.ai.answer({ items: [smartDraft("Milk")] }, { items: [smartDraft("Eggs")] });
    });
    const names = async () => (await client.getList(listId)).items.map(({ name }) => name);
    await quickAdd().fill("milk");
    await button(t("smartAdd.action")).click();
    await button(t("try.add")).click();
    await expect.element(question().getByText(t("aiConsent.detailOnWeb"))).toBeVisible();
    expect(t("aiConsent.detailOnWeb")).toContain("a third-party AI service");
    expect(t("aiConsent.detailOnWeb")).not.toMatch(/Anthropic|Claude|OpenAI/);
    expect(t("aiConsent.detailOnWeb")).toContain(t("smartAdd.action"));
    expect(t("aiConsent.detailOnWeb")).toContain(t("capture.organize"));
    expect(t("aiConsent.detailOnWeb")).toContain(t("account.title"));
    expect(t("aiConsent.detailOnWeb")).not.toContain(t("settings.title"));
    expect(t("aiConsent.detailOnWeb")).toContain("tag names");
    await question()
      .getByRole("button", { name: t("aiConsent.notNow") })
      .click();
    await expect.element(question()).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(state.aiChoice.current()).toEqual(notAllowed);
    await expect.element(quickAdd()).toHaveValue("milk");

    await button(t("try.add")).click();
    await question()
      .getByRole("button", { name: t("aiConsent.allow") })
      .click();
    await expect.poll(names).toEqual(["Bread", "Milk"]);
    expect(sent).toEqual(["smart add: milk"]);

    await quickAdd().fill("eggs");
    await button(t("try.add")).click();
    await expect.poll(names).toEqual(["Bread", "Milk", "Eggs"]);
    await expect.element(question()).not.toBeInTheDocument();
    expect(sent).toEqual(["smart add: milk", "smart add: eggs"]);
  });

  test("Describe it asks first, links to the Privacy Policy and goes ahead on Allow", async () => {
    const sent: string[] = [];
    await open("/", {
      locale: "en",
      aiChoice: notAllowed,
      before: async (local) => {
        countAiRequests(local, sent);
        await local.ai.answer({ list: beachWeekend, reply: "Here it is.", suggestions: [] });
      },
    });
    await page
      .getByRole("button", { name: t("lists.new") })
      .first()
      .click();
    await button(t("listForm.byDescription")).click();
    await page.getByRole("textbox", { name: t("listChat.message") }).fill("Beach weekend");
    await button(t("listChat.send")).click();
    await expect
      .element(question().getByRole("link", { name: t("aiConsent.privacy") }))
      .toHaveAttribute("href", "https://tastik.fabiofiorita.com/privacy");
    expect(sent).toEqual([]);
    await question()
      .getByRole("button", { name: t("aiConsent.allow") })
      .click();
    await expect.element(page.getByText("Flip-flops")).toBeVisible();
    expect(sent).toEqual(["chat: Beach weekend"]);
  });
});

describe("AI features in Account,", () => {
  const { state, open } = useTestApp(1280);
  const t = translator("en");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const aiFeatures = () => page.getByRole("switch", { name: t("account.aiFeatures") });

  test("turned off, hides Smart Add and Describe it, and turned on again brings them back and asks first", async () => {
    const sent: string[] = [];
    const client = await open("/account", {
      locale: "en",
      lists: [groceries],
      before: (local) => countAiRequests(local, sent),
    });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    await aiFeatures().click();
    await expect.element(aiFeatures()).not.toBeChecked();
    expect(state.aiChoice.current()).toEqual({ enabled: false, consented: false });

    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    await expect.element(page.getByRole("textbox", { name: t("try.newItem") })).toBeVisible();
    expect(button(t("smartAdd.action")).elements()).toHaveLength(0);
    await state.router.router.navigate({ to: "/" });
    await page
      .getByRole("button", { name: t("lists.new") })
      .first()
      .click();
    await expect.element(page.getByRole("textbox", { name: t("listForm.name") })).toBeVisible();
    expect(button(t("listForm.byDescription")).elements()).toHaveLength(0);
    await userEvent.keyboard("{Escape}");

    await state.router.router.navigate({ to: "/account" });
    await aiFeatures().click();
    await expect.element(aiFeatures()).toBeChecked();
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    await page.getByRole("textbox", { name: t("try.newItem") }).fill("milk");
    await button(t("smartAdd.action")).click();
    await button(t("try.add")).click();
    await expect
      .element(page.getByRole("alertdialog", { name: t("aiConsent.title") }))
      .toBeVisible();
    expect(sent).toEqual([]);
  });
});

describe("sharing a browser", () => {
  const { open, state } = useTestApp(1280);

  test("asks the next account before sending a description", async () => {
    const sent: string[] = [];
    const client = await open("/", { before: (local) => countAiRequests(local, sent) });
    await openAccountMenu();
    expect(state.aiChoice.current()?.consented).toBe(true);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await page.getByRole("button", { name: "I already have an account" }).click();

    const email = "ana@example.com";
    const password = "correct horse battery";
    await client.signUp({ email, password });
    await client.openLink((await client.lastEmail(email, "verify_email"))!.link);
    await client.signOut();
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabelText("Password").fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "New list" }).first().click();
    await page.getByRole("button", { name: "Describe it" }).click();
    await page.getByRole("textbox", { name: "Message" }).fill("Trip");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect
      .poll(() => sent.length > 0 || page.getByRole("alertdialog").elements().length > 0)
      .toBe(true);
    expect(sent).toEqual([]);
    await expect.element(page.getByRole("alertdialog")).toBeVisible();
  });
});
