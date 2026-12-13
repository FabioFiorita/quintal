import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
import type { MedicineReading } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { LocalCapshugClient } from "@capshug/client/local";
import AccountRoute from "../../app/account/index.tsx";
import ChooseRoute from "../../app/medicines/add/index.tsx";
import DescribeRoute from "../../app/medicines/add/describe.tsx";
import PhotoRoute from "../../app/medicines/add/photo.tsx";
import ReviewRoute from "../../app/medicines/add/review.tsx";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "./flow.tsx";

type Read = MedicineReading["medicines"][number];

const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";
const boxPhoto = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U";

function read(overrides: Partial<Read> = {}): Read {
  return {
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    unit: "count",
    amount: 1,
    times: ["08:00", "20:00"],
    everyHours: null,
    courseDays: null,
    boxSize: null,
    notes: null,
    ...overrides,
  };
}

const prescription = {
  medicines: [
    read(),
    read({ name: "Metformina", strength: "850 mg", times: ["07:00", "19:00"] }),
    read({
      name: "Insulina",
      strength: null,
      form: "injection",
      unit: "iu",
      amount: 10,
      times: ["22:00"],
    }),
  ],
};

const wording = {
  en: {
    photo: "Photo of box or prescription",
    describe: "Describe or dictate",
    byHand: "Enter by hand",
    continue: "Continue",
    missingTime: "Add a time",
    limit:
      "You've reached this month's limit for reading photos and sentences. It resets on January 1.",
    done: "Done",
  },
  "pt-BR": {
    photo: "Foto da caixa ou receita",
    describe: "Descrever ou falar",
    byHand: "Adicionar à mão",
    continue: "Continuar",
    missingTime: "Adicione um horário",
    limit: "Você chegou ao limite do mês para ler fotos e frases. Ele renova em 1 de janeiro.",
    done: "Concluído",
  },
} as const;

const chooser = (
  <AddMedicineFlow>
    <ChooseRoute />
  </AddMedicineFlow>
);

const photoStep = (
  <AddMedicineFlow>
    <PhotoRoute />
    <ReviewRoute />
  </AddMedicineFlow>
);

const describeStep = (
  <AddMedicineFlow>
    <DescribeRoute />
    <ReviewRoute />
  </AddMedicineFlow>
);

const closed = ["/medicines/add/review", "navigation.goBack"];

const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

beforeEach(() => {
  setRegionCode("BR");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  setRegionCode("US");
  vi.useRealTimers();
});

describe.each(["en", "pt-BR"] as const)("adding a medicine with AI on the phone (%s)", (locale) => {
  const { show, leave } = useTestScreen();
  const t = translator(locale);
  const words = wording[locale];

  async function typeSentence() {
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
  }

  async function confirmAndClose() {
    await button(t("aiAdd.confirm")).click();
    await expect.poll(routerNavigations).toEqual(closed);
  }

  test("offers three ways to add, with the photo chosen first", async () => {
    await show(chooser, { locale });
    for (const [title, detail] of [
      [words.photo, t("aiAdd.photoDetail")],
      [words.describe, t("aiAdd.describeDetail")],
      [words.byHand, t("aiAdd.byHandDetail")],
    ] as const) {
      await expect.element(button(title)).toBeVisible();
      await expect.element(button(title).getByText(detail, { exact: true })).toBeVisible();
    }
    await expect.element(button(words.photo)).toHaveAttribute("aria-selected", "true");
    await expect.element(button(words.describe)).toHaveAttribute("aria-selected", "false");
    await expect
      .element(page.getByTestId("keyboard-sticky").getByRole("button", { name: words.continue }))
      .toBeVisible();
    expect(button(t("aiAdd.takePhoto")).elements()).toHaveLength(0);
    expect(textbox(t("aiAdd.sentence")).elements()).toHaveLength(0);
  });

  test.each([
    ["photo", "/medicines/add/photo"],
    ["describe", "/medicines/add/describe"],
    ["byHand", "/medicines/add/manual"],
  ] as const)("Continue on %s opens that way as its own screen", async (method, screen) => {
    await show(chooser, { locale });
    await button(words[method]).click();
    await expect.element(button(words[method])).toHaveAttribute("aria-selected", "true");
    await button(words.continue).click();
    expect(routerNavigations()).toEqual([screen]);
  });

  test("the photo step offers only the camera and the library, together at the bottom", async () => {
    await show(photoStep, { locale });
    const pinned = page.getByTestId("keyboard-sticky");
    const take = pinned.getByRole("button", { name: t("aiAdd.takePhoto"), exact: true });
    const choose = pinned.getByRole("button", { name: t("aiAdd.choosePhoto"), exact: true });
    await expect.element(take).toBeVisible();
    await expect.element(choose).toBeVisible();
    expect(
      take.element().compareDocumentPosition(choose.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(textbox(t("aiAdd.sentence")).elements()).toHaveLength(0);
    expect(button(words.describe).elements()).toHaveLength(0);
  });

  test("the describe step offers only the sentence and the microphone", async () => {
    await show(describeStep, { locale });
    await expect.element(textbox(t("aiAdd.sentence"))).toBeVisible();
    await expect.element(button(t("aiAdd.speak"))).toBeVisible();
    expect(button(t("aiAdd.takePhoto")).elements()).toHaveLength(0);
  });

  test("ADD-1: a box photo fills in the medicine, and Confirm adds it", async () => {
    const { client, photos } = await show(photoStep, {
      locale,
      before: async (local) => local.ai.answer({ medicines: [read({ boxSize: 30 })] }),
    });
    photos.willPick("library", { base64: boxPhoto });
    await button(t("aiAdd.choosePhoto")).click();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
    await expect.element(textbox(t("medicineForm.boxHowMany"))).toHaveValue("30");
    await expect.element(textbox(t("medicineForm.stockHowMany"))).toHaveValue("30");
    await expect.element(textbox(t("medicineForm.strength"))).toHaveValue("50 mg");
    await expect.element(button(t("form.pill"))).toHaveAttribute("aria-selected", "true");
    await expect.element(pickerField(t("schedule.timeNumber", { number: 2 }))).toHaveValue("20:00");
    expect(await client.listMedicines()).toEqual([]);
    await confirmAndClose();
    expect(await client.listMedicines()).toMatchObject([
      {
        name: "Losartana",
        strength: "50 mg",
        form: "pill",
        stock: 30,
        boxSize: 30,
        createdVia: "photo",
        schedules: [{ kind: "times", every: 1, unit: "day" }],
      },
    ]);
  });

  test("ADD-2: a typed sentence gives Losartana 50 mg, 1 pill at 08:00 and 20:00", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) => local.ai.answer({ medicines: [read()] }),
    });
    await typeSentence();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
    await expect.element(textbox(t("medicineForm.strength"))).toHaveValue("50 mg");
    await expect.element(pickerField(t("schedule.timeNumber", { number: 1 }))).toHaveValue("08:00");
    await expect.element(pickerField(t("schedule.timeNumber", { number: 2 }))).toHaveValue("20:00");
    await expect.element(textbox(t("schedule.doseNumber", { number: 1 }))).toHaveValue("1");
    expect(await client.listMedicines()).toEqual([]);
    await confirmAndClose();
    expect(await client.listMedicines()).toMatchObject([
      {
        name: "Losartana",
        strength: "50 mg",
        createdVia: "text",
        schedules: [
          {
            kind: "times",
            times: [
              { time: "08:00", amount: 1 },
              { time: "20:00", amount: 1 },
            ],
          },
        ],
      },
    ]);
  });

  test("ADD-12: US drafts use RxTerms in either app language", async () => {
    setRegionCode("US");
    const { client } = await show(describeStep, {
      locale,
      before: async (local) =>
        local.ai.answer({ medicines: [read({ name: "Tylenol", strength: "500 mg" })] }),
    });
    await typeSentence();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Tylenol");
    await confirmAndClose();
    expect(await client.listMedicines()).toMatchObject([
      { activeIngredient: "acetaminophen", catalogCode: "rxterms:1187315" },
    ]);
  });

  test("ADD-12: a draft matched in the catalog keeps its active ingredient and leaflet once confirmed", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) =>
        local.ai.answer({ medicines: [read({ name: "Losartana Potássica" })] }),
    });
    await typeSentence();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana Potássica");
    await confirmAndClose();
    const [made] = await client.listMedicines();
    expect(made).toMatchObject({ activeIngredient: "losartana", catalogCode: "105830828" });
    expect((await client.medicineInfo(made!.id)).leafletUrl).toContain("105830828");
  });

  test("ADD-12: renaming a matched draft drops the catalog match instead of linking the wrong leaflet", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) =>
        local.ai.answer({ medicines: [read({ name: "Losartana Potássica" })] }),
    });
    await typeSentence();
    await textbox(t("medicineForm.name")).fill("Remédio da pressão");
    await confirmAndClose();
    expect(await client.listMedicines()).toMatchObject([
      { name: "Remédio da pressão", activeIngredient: null, catalogCode: null },
    ]);
  });

  test("ADD-3: speaking fills the sentence, and Continue reads it like ADD-2", async () => {
    const { client, speech } = await show(describeStep, {
      locale,
      speech: { reply: { transcript: sentence } },
      before: async (local) => local.ai.answer({ medicines: [read()] }),
    });
    await button(t("aiAdd.speak")).click();
    await expect.element(textbox(t("aiAdd.sentence"))).toHaveValue(sentence);
    expect(speech.read()).toEqual([
      { call: "listen", language: locale, locale: locale === "en" ? "en-US" : "pt-BR" },
    ]);
    await button(t("aiAdd.continue")).click();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
    await expect.element(pickerField(t("schedule.timeNumber", { number: 2 }))).toHaveValue("20:00");
    expect(await client.listMedicines()).toEqual([]);
  });

  test("ADD-3: without speech recognition there is no microphone, and typing still works", async () => {
    await show(describeStep, { locale, speech: { supported: false } });
    await expect.element(textbox(t("aiAdd.sentence"))).toBeVisible();
    expect(button(t("aiAdd.speak")).elements()).toHaveLength(0);
  });

  test("ADD-3: a refused microphone says so and leaves the sentence to type", async () => {
    await show(describeStep, {
      locale,
      speech: { reply: { error: "permission_denied" } },
    });
    await button(t("aiAdd.speak")).click();
    await expect.element(page.getByText(t("aiAdd.micDenied"))).toBeVisible();
    await expect.element(button(t("aiAdd.speak"))).toBeVisible();
  });

  test("ADD-4: a three-medicine prescription gives three drafts, and Confirm all adds them", async () => {
    const { client, photos } = await show(photoStep, {
      locale,
      before: async (local) => local.ai.answer(prescription),
    });
    photos.willPick("camera", { base64: boxPhoto });
    await button(t("aiAdd.takePhoto")).click();
    for (const name of ["Losartana", "Metformina", "Insulina"]) {
      await expect.element(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    expect(await client.listMedicines()).toEqual([]);
    await button(t("aiAdd.confirmAll")).click();
    await expect.poll(routerNavigations).toEqual(closed);
    const made = await client.listMedicines();
    expect(
      made
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map(({ name, unit, createdVia, schedules }) => ({
          name,
          unit,
          createdVia,
          times: schedules.flatMap((schedule) =>
            schedule.kind === "times"
              ? schedule.times.map(({ time, amount }) => [time, amount])
              : [],
          ),
        })),
    ).toEqual([
      { name: "Insulina", unit: "iu", createdVia: "photo", times: [["22:00", 10]] },
      {
        name: "Losartana",
        unit: "count",
        createdVia: "photo",
        times: [
          ["08:00", 1],
          ["20:00", 1],
        ],
      },
      {
        name: "Metformina",
        unit: "count",
        createdVia: "photo",
        times: [
          ["07:00", 1],
          ["19:00", 1],
        ],
      },
    ]);
  });

  test("ADD-4: one draft can be removed and another confirmed on its own", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) => local.ai.answer(prescription),
    });
    await typeSentence();
    await button(t("aiAdd.remove", { name: "Metformina" })).click();
    await button(t("aiAdd.confirmName", { name: "Insulina" })).click();
    await expect
      .poll(async () => (await client.listMedicines()).map(({ name }) => name))
      .toEqual(["Insulina"]);
    await expect.element(page.getByRole("heading", { name: "Losartana" })).toBeVisible();
    expect(page.getByRole("heading", { name: "Insulina" }).elements()).toHaveLength(0);
    expect(routerNavigations()).toEqual(["/medicines/add/review"]);
    await confirmAndClose();
    expect((await client.listMedicines()).map(({ name }) => name).sort()).toEqual([
      "Insulina",
      "Losartana",
    ]);
  });

  test("ADD-5: a draft with no times marks the time, keeps Confirm off until one is set, and leaving adds nothing", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) => local.ai.answer({ medicines: [read({ times: [] })] }),
    });
    await typeSentence();
    const time = pickerField(t("schedule.timeNumber", { number: 1 }));
    await expect.element(time).toHaveTextContent(words.missingTime);
    await expect.element(button(t("aiAdd.confirm"))).toHaveAttribute("aria-disabled", "true");
    await expect.element(page.getByText(t("schedule.missingTime"))).toBeVisible();
    await pick(time, "09:00", { done: words.done });
    await expect.element(button(t("aiAdd.confirm"))).not.toHaveAttribute("aria-disabled", "true");
    leave();
    expect(await client.listMedicines()).toEqual([]);
    expect(routerNavigations()).toEqual(["/medicines/add/review"]);
  });

  test("ADD-5: an unread name stays empty and marked until it is typed", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) => local.ai.answer({ medicines: [read({ name: null })] }),
    });
    await typeSentence();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("");
    await expect.element(page.getByText(t("medicineForm.invalidName"))).toBeVisible();
    await expect.element(button(t("aiAdd.confirm"))).toHaveAttribute("aria-disabled", "true");
    await textbox(t("medicineForm.name")).fill("Losartana");
    await confirmAndClose();
    expect(await client.listMedicines()).toMatchObject([{ name: "Losartana" }]);
  });

  test("a failed read offers Try again, which reads the same sentence again", async () => {
    const { client } = await show(describeStep, {
      locale,
      before: async (local) => local.ai.breakDown(true),
    });
    await typeSentence();
    await expect.element(page.getByText(t("aiAdd.failed"))).toBeVisible();
    client.ai.breakDown(false);
    client.ai.answer({ medicines: [read()] });
    await button(t("app.retry")).click();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
  });

  test("a refused camera says so, and a photo with no medicine says nothing was found", async () => {
    const { client, photos } = await show(photoStep, { locale });
    photos.willPick("camera", "denied");
    await button(t("aiAdd.takePhoto")).click();
    await expect.element(page.getByText(t("aiAdd.cameraDenied"))).toBeVisible();
    client.ai.answer({ medicines: [] });
    photos.willPick("library", { base64: boxPhoto });
    await button(t("aiAdd.choosePhoto")).click();
    await expect.element(page.getByText(t("aiAdd.nothingFound"))).toBeVisible();
    expect(page.getByText(t("aiAdd.cameraDenied")).elements()).toHaveLength(0);
  });

  test("PLT-15: with Apple's model, a typed sentence is read on the phone without using the monthly limit", async () => {
    const { apple } = await show(describeStep, {
      locale,
      apple: { answer: () => ({ medicines: [read({ name: "Losartana Potássica" })] }) },
      before: async (local) => local.ai.limitTo(0),
    });
    await typeSentence();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana Potássica");
    await expect.element(pickerField(t("schedule.timeNumber", { number: 2 }))).toHaveValue("20:00");
    expect(apple.requests).toMatchObject([{ prompt: sentence }]);
  });

  test("ADD-6: past the monthly limit it says when the limit resets, and Enter by hand opens the form", async () => {
    await show(describeStep, { locale, before: async (local) => local.ai.limitTo(0) });
    await typeSentence();
    await expect.element(page.getByText(words.limit)).toBeVisible();
    await button(words.byHand).click();
    expect(routerNavigations()).toEqual(["/medicines/add/manual"]);
  });
});

describe.each(["en", "pt-BR"] as const)("asking before the first AI use (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);
  const notice = () => page.getByRole("alertdialog", { name: t("aiNotice.title") });
  const notAllowed = { enabled: true, consented: false };

  function countDrafts(local: LocalCapshugClient, sent: unknown[]) {
    const draftMedicines = local.draftMedicines.bind(local);
    local.draftMedicines = (input) => {
      sent.push(input);
      return draftMedicines(input);
    };
  }

  test("SET-6: names Google (Gemini), sends nothing on Not now, goes ahead on Allow and doesn't ask again", async () => {
    const sent: unknown[] = [];
    const { photos, aiChoice } = await show(
      <AddMedicineFlow>
        <DescribeRoute />
        <PhotoRoute />
        <ReviewRoute />
      </AddMedicineFlow>,
      {
        locale,
        aiChoice: notAllowed,
        before: async (local) => {
          countDrafts(local, sent);
          local.ai.answer({ medicines: [] }, { medicines: [read()] });
        },
      },
    );
    photos.willPick("library", { base64: boxPhoto });
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
    await expect.element(notice().getByRole("paragraph")).toHaveTextContent(t("aiNotice.detail"));
    expect(t("aiNotice.detail")).toContain("Google (Gemini)");
    await notice()
      .getByRole("button", { name: t("aiNotice.notNow") })
      .click();
    await expect.element(notice()).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(aiChoice.current()).toEqual(notAllowed);

    await button(t("aiAdd.continue")).click();
    await notice()
      .getByRole("button", { name: t("aiNotice.allow") })
      .click();
    await expect.element(page.getByText(t("aiAdd.nothingFound"))).toBeVisible();
    expect(sent).toEqual([{ text: sentence, region: "BR" }]);
    expect(aiChoice.current()).toEqual({ enabled: true, consented: true });

    await button(t("aiAdd.choosePhoto")).click();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
    expect(notice().elements()).toHaveLength(0);
    expect(sent).toHaveLength(2);
  });

  test("SET-6: with Apple's model, the question names Apple and Google", async () => {
    await show(describeStep, { locale, aiChoice: notAllowed, apple: { available: true } });
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
    await expect
      .element(
        page
          .getByRole("alertdialog", { name: t("aiNotice.titleWithApple") })
          .getByRole("paragraph"),
      )
      .toHaveTextContent(t("aiNotice.detailWithApple"));
    expect(t("aiNotice.detailWithApple")).toContain("Private Cloud Compute");
    expect(t("aiNotice.detailWithApple")).toContain("Google (Gemini)");
  });

  test("SET-6: the question opens the Privacy Policy before a photo is taken", async () => {
    const sent: unknown[] = [];
    const { photos, aiChoice } = await show(photoStep, {
      locale,
      aiChoice: notAllowed,
      before: async (local) => countDrafts(local, sent),
    });
    photos.willPick("camera", { base64: boxPhoto });
    await button(t("aiAdd.takePhoto")).click();
    await notice()
      .getByRole("button", { name: t("aiNotice.privacy") })
      .click();
    expect(routerNavigations()).toEqual(["/medicines/add/privacy"]);
    expect(aiChoice.current()).toEqual(notAllowed);
    expect(sent).toEqual([]);
    expect(page.getByText(t("aiAdd.reading")).elements()).toHaveLength(0);
  });
});

describe.each(["en", "pt-BR"] as const)("AI features in Account (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);
  const aiFeatures = () => page.getByRole("switch", { name: t("account.aiFeatures") });

  test("SET-6: turned off, Add medicine opens straight on the form, and turned on again it offers AI and asks first", async () => {
    const { aiChoice } = await show(
      <>
        <AccountRoute />
        <AddMedicineFlow>
          <ChooseRoute />
          <DescribeRoute />
        </AddMedicineFlow>
      </>,
      { locale },
    );
    await expect.element(aiFeatures()).toBeChecked();
    await expect.element(button(wording[locale].photo)).toBeVisible();

    await aiFeatures().click();
    await expect.element(aiFeatures()).not.toBeChecked();
    await expect.element(textbox(t("medicineForm.name"))).toBeVisible();
    expect(button(wording[locale].photo).elements()).toHaveLength(0);
    expect(aiChoice.current()).toEqual({ enabled: false, consented: false });

    await aiFeatures().click();
    await expect.element(button(wording[locale].photo)).toBeVisible();
    expect(aiChoice.current()).toEqual({ enabled: true, consented: false });
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).last().click();
    await expect
      .element(page.getByRole("alertdialog", { name: t("aiNotice.title") }))
      .toBeVisible();
  });
});
