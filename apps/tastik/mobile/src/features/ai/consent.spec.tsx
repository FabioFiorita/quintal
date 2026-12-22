import { forgetRouterNavigations } from "@quintal/mobile-testing/expo-router";
import type { createLocalTastikClient, ListSeed } from "@tastik/client/local";
import type { ItemDraft, SmartAddDraft } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";
import { NewListScreen } from "../new-list/screen.tsx";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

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
const milkNote = "We are almost out of milk again";
const eggsNote = "Get some eggs for the weekend too";
const notAllowed = { enabled: true, consented: false };
const list = <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />;

function countAiRequests(local: LocalClient, sent: string[]) {
  const previewItems = local.previewItems.bind(local);
  const chatList = local.chatList.bind(local);
  local.previewItems = (listId, input) => {
    sent.push(`smart add: ${input.note}`);
    return previewItems(listId, input);
  };
  local.chatList = (input) => {
    sent.push(`chat: ${input.message}`);
    return chatList(input);
  };
}

async function itemNames(client: LocalClient) {
  const [summary] = await client.listLists();
  return (await client.getList(summary?.id ?? "")).items.map((item) => item.name);
}

beforeEach(() => forgetRouterNavigations());
afterEach(() => vi.restoreAllMocks());

describe.each(["en", "pt-BR"] as const)(
  "asking before Tastik's AI features send anything (%s)",
  (locale) => {
    const { show } = useTestScreen();
    const t = translator(locale);
    const question = () => page.getByRole("alertdialog", { name: t("aiConsent.title") });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const quickAdd = () => page.getByRole("textbox", { name: t("try.addPlaceholder") });

    test("Smart Add says a third-party AI service gets the data, sends nothing on Not now, goes ahead on Allow and doesn't ask again", async () => {
      const sent: string[] = [];
      const { client, aiChoice } = await show(list, {
        locale,
        lists: [groceries],
        aiChoice: notAllowed,
        before: async (local) => {
          countAiRequests(local, sent);
          local.ai.answer({ items: [smartDraft("Milk")] }, { items: [smartDraft("Eggs")] });
        },
      });
      expect(t("aiConsent.detailOnPhone")).toContain(
        locale === "en" ? "a third-party AI service" : "um serviço de IA de terceiros",
      );
      expect(t("aiConsent.detailOnPhone")).not.toMatch(/Anthropic|Claude|OpenAI/);
      expect(t("aiConsent.detailOnPhone")).toContain(t("capture.organize"));
      expect(t("aiConsent.detailOnPhone")).not.toContain(t("smartAdd.action"));
      expect(t("aiConsent.detailOnPhone")).toContain(t("settings.title"));
      expect(t("aiConsent.detailOnPhone")).not.toContain(t("account.title"));
      expect(t("aiConsent.detailOnPhone")).toContain(
        locale === "en" ? "tag names" : "nomes das etiquetas",
      );
      await quickAdd().fill(milkNote);
      await button(t("capture.organize")).click();
      await expect
        .element(question().getByRole("paragraph"))
        .toHaveTextContent(t("aiConsent.detailOnPhone"));
      await question()
        .getByRole("button", { name: t("aiConsent.notNow") })
        .click();
      await expect.element(question()).not.toBeInTheDocument();
      expect(sent).toEqual([]);
      expect(aiChoice.current()).toEqual(notAllowed);
      await expect.element(quickAdd()).toHaveValue(milkNote);

      await button(t("capture.organize")).click();
      await question()
        .getByRole("button", { name: t("aiConsent.allow") })
        .click();
      await button(t("try.add")).click();
      await expect.poll(() => itemNames(client)).toEqual(["Bread", "Milk"]);
      expect(sent).toEqual([`smart add: ${milkNote}`]);

      await quickAdd().fill(eggsNote);
      await button(t("capture.organize")).click();
      await button(t("try.add")).click();
      await expect.poll(() => itemNames(client)).toEqual(["Bread", "Milk", "Eggs"]);
      expect(question().elements()).toHaveLength(0);
    });

    test("Describe a list asks first, and opens the Privacy Policy on the website", async () => {
      const sent: string[] = [];
      const opened = vi.spyOn(Linking, "openURL");
      await show(<NewListScreen />, {
        locale,
        aiChoice: notAllowed,
        before: async (local) => {
          countAiRequests(local, sent);
          local.ai.answer({ list: beachWeekend, reply: "Here it is.", suggestions: [] });
        },
      });
      await button(t("lists.describeIt")).click();
      const message = page.getByRole("textbox", { name: t("listChat.message") });
      await message.fill("Beach weekend");
      await button(t("listChat.send")).click();
      await question()
        .getByRole("button", { name: t("aiConsent.privacy") })
        .click();
      expect(opened).toHaveBeenCalledWith(
        locale === "en"
          ? "https://tastik.fabiofiorita.com/privacy"
          : "https://tastik.fabiofiorita.com/pt-BR/privacy",
      );
      expect(sent).toEqual([]);

      await expect.element(message).toHaveValue("Beach weekend");
      await button(t("listChat.send")).click();
      await question()
        .getByRole("button", { name: t("aiConsent.allow") })
        .click();
      await expect.element(page.getByText("Flip-flops")).toBeVisible();
      expect(sent).toEqual(["chat: Beach weekend"]);
    });
  },
);

describe.each(["en", "pt-BR"] as const)("AI features in Account on the phone (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const aiFeatures = () => page.getByRole("switch", { name: t("account.aiFeatures") });

  test("turned off, hides Smart Add and Describe a list, and turned on again brings them back and asks first", async () => {
    const sent: string[] = [];
    const { aiChoice } = await show(
      <>
        <AccountRoute />
        {list}
        <NewListScreen />
      </>,
      {
        locale,
        lists: [groceries],
        before: async (local) => countAiRequests(local, sent),
      },
    );
    await page.getByRole("textbox", { name: t("try.addPlaceholder") }).fill(milkNote);
    await expect.element(button(t("capture.organize"))).toBeVisible();
    await expect.element(button(t("lists.describeIt"))).toBeVisible();

    await aiFeatures().click();
    await expect.element(aiFeatures()).not.toBeChecked();
    await expect.element(button(t("capture.organize"))).not.toBeInTheDocument();
    await expect.element(button(t("lists.describeIt"))).not.toBeInTheDocument();
    await expect.element(page.getByRole("textbox", { name: t("lists.name") })).toBeVisible();
    expect(aiChoice.current()).toEqual({ enabled: false, consented: false });

    await aiFeatures().click();
    await expect.element(button(t("capture.organize"))).toBeVisible();
    await expect.element(button(t("lists.describeIt"))).toBeVisible();
    await button(t("capture.organize")).click();
    await expect
      .element(page.getByRole("alertdialog", { name: t("aiConsent.title") }))
      .toBeVisible();
    expect(sent).toEqual([]);
  });
});
