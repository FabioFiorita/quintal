import type { LocalCapshugClient } from "@capshug/client/local";
import { messageRead, read } from "@capshug/contracts/testing";
import { translator } from "@capshug/i18n";
import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import DescribeRoute from "../../app/medicines/add/describe.tsx";
import EditRoute from "../../app/medicines/add/edit.tsx";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "./flow.tsx";

const t = translator("en");
const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";

const chatStep = (
  <AddMedicineFlow>
    <DescribeRoute />
  </AddMedicineFlow>
);

const chatAndEdit = (
  <AddMedicineFlow>
    <DescribeRoute />
    <EditRoute />
  </AddMedicineFlow>
);

const button = (name: string) => page.getByRole("button", { name, exact: true });
const message = () => page.getByRole("textbox", { name: t("medicineChat.message"), exact: true });
const said = (text: string) => page.getByText(text, { exact: true });

async function say(text: string) {
  await message().fill(text);
  await button(t("medicineChat.send")).click();
}

function tapKeepingFocus(target: ReturnType<typeof button>) {
  target.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

function record(local: LocalCapshugClient, sent: unknown[]) {
  const draftMedicines = local.draftMedicines.bind(local);
  local.draftMedicines = (input) => {
    sent.push(input);
    return draftMedicines(input);
  };
}

beforeEach(() => {
  setRegionCode("BR");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  setRegionCode("US");
  vi.useRealTimers();
});

describe("the chat that adds a medicine", () => {
  const { show, leave } = useTestScreen();

  test("ADD-2: a full sentence is asked only how many are left, and Confirm adds it", async () => {
    const { client } = await show(chatStep, {
      timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
      before: async (local) => local.ai.answer(messageRead([read()])),
    });
    await expect.element(said(t("medicineChat.hello"))).toBeVisible();
    await say(sentence);
    await expect.element(said(sentence)).toBeVisible();
    await expect
      .element(
        said("Losartana 50 mg. How many pills are left? Capshug warns you before they run out."),
      )
      .toBeVisible();
    await button("60").click();
    await expect.element(said(t("medicineChat.check"))).toBeVisible();
    for (const fact of ["50 mg", "1 pill", "Every day", "60 pills"]) {
      await expect.element(said(fact)).toBeVisible();
    }
    expect(await client.listMedicines()).toEqual([]);
    await button(t("aiAdd.confirm")).click();
    await expect.element(said(t("medicineChat.added"))).toBeVisible();
    await expect
      .element(page.getByText(/^Losartana is on the list\. Next dose .*8:00.*\.$/))
      .toBeVisible();
    expect(await client.listMedicines()).toMatchObject([
      {
        name: "Losartana",
        strength: "50 mg",
        stock: 60,
        createdVia: "text",
        schedules: [
          {
            kind: "times",
            every: 1,
            unit: "day",
            times: [
              { time: "08:00", amount: 1 },
              { time: "20:00", amount: 1 },
            ],
          },
        ],
      },
    ]);
    expect(routerNavigations()).toEqual([]);
    await button(t("medicineChat.done")).click();
    expect(routerNavigations()).toEqual(["navigation.goBack"]);
  });

  test("ADD-5: it asks for the times and the dose it didn't get, and the answers are taps the AI never sees", async () => {
    const sent: unknown[] = [];
    const { client } = await show(chatStep, {
      before: async (local) => {
        record(local, sent);
        local.ai.answer(messageRead([read({ times: [], amount: null, form: null, unit: null })]));
      },
    });
    await say("Losartana 50 mg de manhã e de noite");
    await expect.element(said("Losartana 50 mg. What times?")).toBeVisible();
    await expect.element(button(t("medicineChat.chooseTimes"))).toBeDisabled();
    await page.getByRole("checkbox").nth(5).click();
    await page.getByRole("checkbox").nth(2).click();
    await pick(pickerField(t("medicineChat.otherTime")), "13:30");
    await page.getByRole("button", { name: /^Use .*8:00.*1:30.*8:00/ }).click();
    await expect.element(said("How much each time?")).toBeVisible();
    await button("1 capsule").click();
    await button(t("medicineChat.dontCount")).click();
    await button(t("aiAdd.confirm")).click();
    await expect.element(button(t("medicineChat.done"))).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(await client.listMedicines()).toMatchObject([
      {
        form: "capsule",
        stock: null,
        schedules: [
          {
            times: [
              { time: "08:00", amount: 1 },
              { time: "13:30", amount: 1 },
              { time: "20:00", amount: 1 },
            ],
          },
        ],
      },
    ]);
  });

  test("a weekly medicine with no day is asked which days, and is saved on them", async () => {
    const weekly = { every: 1, unit: "week", weekdays: [], daysOn: null, daysOff: null };
    const { client } = await show(chatStep, {
      before: async (local) =>
        local.ai.answer(messageRead([read({ repeats: weekly, stock: 4, times: ["08:00"] })])),
    });
    await say("Losartana uma vez por semana");
    await page.getByRole("checkbox", { name: "Mon" }).click();
    await button("Use Mon").click();
    await expect.element(said("Every week on Mon")).toBeVisible();
    await button(t("aiAdd.confirm")).click();
    await expect.element(button(t("medicineChat.done"))).toBeVisible();
    expect(await client.listMedicines()).toMatchObject([
      { schedules: [{ unit: "week", weekdays: [1] }] },
    ]);
  });

  test("only when needed is an answer to the times, and asks for no dose", async () => {
    const { client } = await show(chatStep, {
      before: async (local) =>
        local.ai.answer(messageRead([read({ times: [], amount: null, stock: 10 })])),
    });
    await say("Losartana");
    await button(t("medicineChat.onlyWhenNeeded")).click();
    await button(t("aiAdd.confirm")).click();
    await expect.element(said("Losartana is on the list.")).toBeVisible();
    expect(await client.listMedicines()).toMatchObject([{ schedules: [{ kind: "as_needed" }] }]);
  });

  test("a typed number answers the dose in mL without the AI", async () => {
    const sent: unknown[] = [];
    const { client } = await show(chatStep, {
      before: async (local) => {
        record(local, sent);
        local.ai.answer(
          messageRead([read({ name: "Xarope", form: "liquid", unit: "ml", amount: null })]),
        );
      },
    });
    await say("Xarope às 8h e às 20h");
    await expect.element(said("Xarope 50 mg. How much each time, in mL?")).toBeVisible();
    await say("7.5");
    await say("100");
    await button(t("aiAdd.confirm")).click();
    await expect.element(button(t("medicineChat.done"))).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(await client.listMedicines()).toMatchObject([
      { stock: 100, schedules: [{ times: [{ amount: 7.5 }, { amount: 7.5 }] }] },
    ]);
  });

  test("a keyboard that sends Enter twice answers once", async () => {
    await show(chatStep, {
      before: async (local) => local.ai.answer(messageRead([read({ amount: null })])),
    });
    await say(sentence);
    await expect.element(button("2 pills")).toBeVisible();
    await message().fill("2");
    const field = message().element();
    for (const _ of [1, 2]) {
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    }
    await expect.element(button(t("medicineChat.dontCount"))).toBeVisible();
    expect(said("2").elements()).toHaveLength(1);
  });

  test("a correction goes with the medicine so far and changes its card, and any other text is an answer to the question", async () => {
    const sent: unknown[] = [];
    const { client } = await show(chatStep, {
      before: async (local) => {
        record(local, sent);
        local.ai.answer(
          messageRead([read()]),
          messageRead([{ ...read({ stock: 40 }), changes: 1 }]),
          messageRead([{ ...read({ stock: 40, times: ["09:00"] }), changes: 1 }]),
        );
      },
    });
    await say(sentence);
    await say("uns 40");
    await expect.element(said("40 pills")).toBeVisible();
    await message().fill("na verdade é às 9h");
    expect(button(t("aiAdd.confirm")).elements()).toHaveLength(0);
    await button(t("medicineChat.send")).click();
    await expect.element(page.getByText(/^9:00/)).toBeVisible();
    expect(sent).toMatchObject([
      { text: sentence },
      { asked: { medicine: 1, about: "stock" }, soFar: [{ name: "Losartana", stock: null }] },
      { text: "na verdade é às 9h", soFar: [{ stock: 40, times: ["08:00", "20:00"] }] },
    ]);
    expect(await client.listMedicines()).toEqual([]);
    await button(t("aiAdd.confirm")).click();
    await expect
      .poll(() => client.listMedicines())
      .toMatchObject([{ stock: 40, schedules: [{ times: [{ time: "09:00" }] }] }]);
  });

  test("ADD-4: several medicines get a card each, one can be removed, and one button confirms the rest", async () => {
    const { client } = await show(chatStep, {
      before: async (local) =>
        local.ai.answer(
          messageRead([read(), read({ name: "Metformina" }), read({ name: "Vitamina D" })]),
        ),
    });
    await say("três remédios");
    await expect.element(said(t("medicineChat.checkMany", { number: 3 }))).toBeVisible();
    await button(t("aiAdd.remove", { name: "Metformina" })).click();
    await expect.element(said(t("medicineChat.checkMany", { number: 2 }))).toBeVisible();
    await button(t("medicineChat.confirmMany", { number: 2 })).click();
    await expect.element(said(t("medicineChat.inListMany", { number: 2 }))).toBeVisible();
    expect((await client.listMedicines()).map(({ name }) => name).sort()).toEqual([
      "Losartana",
      "Vitamina D",
    ]);
  });

  test("when saving stops halfway, confirming again saves only what was left", async () => {
    const { client } = await show(chatStep, {
      before: async (local) => {
        local.ai.answer(messageRead([read(), read({ name: "Metformina" })]));
        const create = local.createMedicine.bind(local);
        vi.spyOn(local, "createMedicine")
          .mockImplementationOnce(create)
          .mockRejectedValueOnce(new TypeError("Network request failed"));
      },
    });
    await say("dois remédios");
    await button(t("medicineChat.confirmMany", { number: 2 })).click();
    await expect.element(page.getByRole("alert")).toBeVisible();
    await button(t("aiAdd.confirm")).click();
    await expect
      .poll(async () => (await client.listMedicines()).map(({ name }) => name).sort())
      .toEqual(["Losartana", "Metformina"]);
  });

  test("ADD-5: Edit opens every field, and what was edited is what is saved", async () => {
    const { client } = await show(chatAndEdit, {
      before: async (local) =>
        local.ai.answer(messageRead([read({ name: "Losartana Potássica", stock: 30 })])),
    });
    await say(sentence);
    await button(t("aiAdd.edit", { name: "Losartana Potássica" })).click();
    const name = page.getByRole("textbox", { name: t("medicineForm.name"), exact: true });
    await name.fill("");
    await button(t("medicineChat.ready")).click();
    await expect.element(said(t("medicineForm.invalidName"))).toBeVisible();
    await name.fill("Remédio da pressão");
    await button(t("medicineChat.ready")).click();
    expect(routerNavigations()).toEqual(["/medicines/add/edit", "back"]);
    await button(t("aiAdd.confirm")).click();
    await expect
      .poll(() => client.listMedicines())
      .toMatchObject([{ name: "Remédio da pressão", catalogCode: null }]);
  });

  test("a question about health always gets the same words, and adds nothing", async () => {
    const { client } = await show(chatStep, {
      before: async (local) => local.ai.answer(messageRead([], { healthQuestion: true })),
    });
    await say("Posso tomar ibuprofeno com a losartana?");
    await expect.element(said(t("medicineChat.health"))).toBeVisible();
    await expect.element(said(t("medicineChat.healthHere"))).toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
  });

  test("a message with no medicine says so, and one that changes nothing keeps the card", async () => {
    await show(chatStep, {
      before: async (local) =>
        local.ai.answer(messageRead([]), messageRead([read({ stock: 1 })]), messageRead([])),
    });
    await say("oi");
    await expect.element(said(t("medicineChat.nothingFound"))).toBeVisible();
    await say(sentence);
    await expect.element(button(t("aiAdd.confirm"))).toBeVisible();
    await say("hmm");
    await expect.element(said(t("medicineChat.notUnderstood"))).toBeVisible();
    await expect.element(button(t("aiAdd.confirm"))).toBeVisible();
  });

  test("while it reads it shows the message and how far it is, and nothing can be sent twice", async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    await show(chatStep, {
      before: async (local) => {
        local.ai.answer(messageRead([read()]));
        const draftMedicines = local.draftMedicines.bind(local);
        local.draftMedicines = async (input) => {
          await promise;
          return draftMedicines(input);
        };
      },
    });
    await say(sentence);
    await expect
      .element(page.getByRole("progressbar", { name: t("medicineChat.reading") }))
      .toBeInTheDocument();
    await expect.element(said(sentence)).toBeVisible();
    await message().fill("de novo");
    await expect.element(button(t("medicineChat.send"))).toBeDisabled();
    resolve();
    await expect.element(button(t("medicineChat.dontCount"))).toBeVisible();
  });

  test("a failed read offers Try again, which reads the same message once more", async () => {
    const { client } = await show(chatStep, {
      before: async (local) => local.ai.breakDown(true),
    });
    await say(sentence);
    await expect.element(said(t("aiAdd.failed"))).toBeVisible();
    await expect.element(button(t("aiAdd.addManually"))).toBeVisible();
    client.ai.breakDown(false);
    client.ai.answer(messageRead([read()]));
    await button(t("app.retry")).click();
    await expect.element(button(t("medicineChat.dontCount"))).toBeVisible();
    expect(said(sentence).elements()).toHaveLength(1);
    expect(said(t("aiAdd.failed")).elements()).toHaveLength(0);
  });

  test("ADD-6: past the monthly limit it says when it resets, and Enter by hand opens the form", async () => {
    await show(chatStep, { before: async (local) => local.ai.limitTo(0) });
    await say(sentence);
    await expect
      .element(said("You've reached this month's message limit. It resets on January 1."))
      .toBeVisible();
    expect(message().elements()).toHaveLength(0);
    await button(t("aiAdd.addManually")).click();
    expect(routerNavigations()).toEqual(["/medicines/add/manual"]);
  });

  test("ADD-6: a medicine already read can still be confirmed after the limit", async () => {
    const { client } = await show(chatStep, {
      before: async (local) => {
        local.ai.limitTo(1);
        local.ai.answer(messageRead([read({ stock: 5 })]));
      },
    });
    await say(sentence);
    await expect.element(button(t("aiAdd.confirm"))).toBeVisible();
    await say("na verdade é às 9h");
    await expect.element(said(t("medicineChat.limitHere"))).toBeVisible();
    await button(t("aiAdd.confirm")).click();
    await expect.poll(() => client.listMedicines()).toHaveLength(1);
  });

  test("a save that fails keeps the card and says why, and leaving adds nothing", async () => {
    const { client } = await show(chatStep, {
      before: async (local) => {
        local.ai.answer(messageRead([read({ stock: 5 })]));
        local.failNext("createMedicine", new TypeError("Network request failed"));
      },
    });
    await say(sentence);
    await button(t("aiAdd.confirm")).click();
    await expect.element(page.getByRole("alert")).toBeVisible();
    await expect.element(button(t("aiAdd.confirm"))).toBeEnabled();
    leave();
    expect(await client.listMedicines()).toEqual([]);
  });

  test("ADD-3: spoken words land in the field to be checked, and nothing is sent until Send", async () => {
    const sent: unknown[] = [];
    const pt = translator("pt-BR");
    const { speech, client } = await show(chatStep, {
      locale: "pt-BR",
      before: async (local) => {
        record(local, sent);
        local.ai.answer(messageRead([read({ stock: 5 })]));
      },
    });
    await button(pt("aiAdd.speak")).click();
    await expect.element(said(pt("aiAdd.listening"))).toBeVisible();
    speech.hear("Losartana 50 mg", false);
    await expect.element(said("Losartana 50 mg")).toBeVisible();
    speech.hear(sentence, true);
    await button(pt("aiAdd.stopListening")).click();
    const field = page.getByRole("textbox", { name: pt("medicineChat.message"), exact: true });
    await expect.element(field).toHaveValue(sentence);
    expect(speech.read()).toMatchObject([{ call: "listen", locale: "pt-BR" }, { call: "stop" }]);
    expect(sent).toEqual([]);
    await button(pt("medicineChat.send")).click();
    await expect.element(said("Todos os dias")).toBeVisible();
    await button(pt("aiAdd.confirm")).click();
    await expect.poll(() => client.listMedicines()).toMatchObject([{ createdVia: "voice" }]);
  });

  test("ADD-3: without speech recognition there is no microphone, and a refused one says so", async () => {
    await show(chatStep, { speech: { supported: false } });
    await expect.element(message()).toBeVisible();
    expect(button(t("aiAdd.speak")).elements()).toHaveLength(0);
    leave();
    await show(chatStep, { speech: { reply: { error: "permission_denied" } } });
    await button(t("aiAdd.speak")).click();
    await expect.element(said(t("aiAdd.micDenied"))).toBeVisible();
    await expect.element(button(t("aiAdd.speak"))).toBeVisible();
  });

  test("ADD-12: a medicine matched in the catalog keeps its ingredient and leaflet", async () => {
    const { client } = await show(chatStep, {
      before: async (local) =>
        local.ai.answer(messageRead([read({ name: "Losartana Potássica", stock: 5 })])),
    });
    await say("Losartana Potássica 50 mg");
    await button(t("aiAdd.confirm")).click();
    await expect.element(button(t("medicineChat.done"))).toBeVisible();
    const [made] = await client.listMedicines();
    expect(made).toMatchObject({ activeIngredient: "losartana", catalogCode: "105830828" });
    expect((await client.medicineInfo(made!.id)).leafletUrl).toContain("105830828");
  });

  test("SET-6: the first message asks to allow AI, Not now sends nothing and keeps the text, and Allow asks once", async () => {
    const sent: unknown[] = [];
    const notAllowed = { enabled: true, consented: false };
    const { aiChoice, analytics } = await show(chatStep, {
      aiChoice: notAllowed,
      before: async (local) => {
        record(local, sent);
        local.ai.answer(messageRead([]), messageRead([read()]));
      },
    });
    const notice = page.getByRole("alertdialog", { name: t("aiNotice.title") });
    await say(sentence);
    await expect.element(notice.getByText(/a third-party AI service/)).toBeVisible();
    for (const locale of ["en", "pt-BR"] as const)
      expect(translator(locale)("aiNotice.detail")).not.toMatch(/Anthropic|Claude|OpenAI/);
    await notice.getByRole("button", { name: t("aiNotice.notNow") }).click();
    await expect.element(message()).toHaveValue(sentence);
    expect(sent).toEqual([]);
    expect(aiChoice.current()).toEqual(notAllowed);
    await button(t("medicineChat.send")).click();
    await notice.getByRole("button", { name: t("aiNotice.allow") }).click();
    await expect.element(said(t("medicineChat.nothingFound"))).toBeVisible();
    expect(sent).toEqual([{ text: sentence, region: "BR" }]);
    await say(sentence);
    await expect.element(button(t("medicineChat.dontCount"))).toBeVisible();
    expect(notice.elements()).toHaveLength(0);
    expect(JSON.stringify(analytics.read())).not.toMatch(/Losartana|50 mg/);
  });

  test("sending a message and tapping an answer close the keyboard, so the reply isn't behind it", async () => {
    await show(chatStep, {
      before: async (local) =>
        local.ai.answer(messageRead([read({ amount: null, form: null, unit: null })])),
    });
    await message().fill(sentence);
    tapKeepingFocus(button(t("medicineChat.send")));
    await expect.element(said("Losartana 50 mg. How much each time?")).toBeVisible();
    await expect.element(message()).not.toHaveFocus();
    await message().click();
    await expect.element(message()).toHaveFocus();
    tapKeepingFocus(button("1 capsule"));
    await expect.element(button(t("medicineChat.dontCount"))).toBeVisible();
    await expect.element(message()).not.toHaveFocus();
  });

  test("a reply longer than the screen is read from its start", async () => {
    await page.viewport(390, 300);
    await show(chatStep, {
      before: async (local) =>
        local.ai.answer(
          messageRead([read(), read({ name: "Metformina" }), read({ name: "Vitamina D" })]),
        ),
    });
    await say("três remédios");
    const reply = said(t("medicineChat.checkMany", { number: 3 }));
    await expect.element(reply).toBeInViewport();
    await expect.element(button(t("aiAdd.edit", { name: "Vitamina D" }))).not.toBeInViewport();
    await expect.poll(() => page.getByTestId("scroll-view").element().scrollTop).toBeGreaterThan(0);
  });
});
