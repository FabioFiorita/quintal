import type { MedicineReading } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AiAddRoute from "../../app/medicines/add.tsx";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";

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

const button = (name: string) => page.getByRole("button", { name, exact: true });
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe.each(["en", "pt-BR"] as const)("adding a medicine with AI on the phone (%s)", (locale) => {
  const { show, leave } = useTestScreen();
  const t = translator(locale);
  const words = wording[locale];

  async function openStep(title: string) {
    await button(title).click();
    await button(t("aiAdd.continue")).click();
  }

  const openPhoto = () => openStep(t("aiAdd.photo"));
  const openDescribe = () => openStep(t("aiAdd.describe"));

  async function typeSentence() {
    await openDescribe();
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
  }

  async function confirmAndClose() {
    await button(t("aiAdd.confirm")).click();
    await expect.poll(routerNavigations).toEqual(["back"]);
  }

  test("offers three ways to add, with the photo chosen first", async () => {
    await show(<AiAddRoute />, { locale });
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
    await expect.element(button(words.continue)).toBeVisible();
    expect(button(t("aiAdd.takePhoto")).elements()).toHaveLength(0);
    expect(textbox(t("aiAdd.sentence")).elements()).toHaveLength(0);
  });

  test("Continue on the photo opens only the photo step, and Choose another way goes back", async () => {
    await show(<AiAddRoute />, { locale });
    await button(words.continue).click();
    await expect.element(button(t("aiAdd.takePhoto"))).toBeVisible();
    await expect.element(button(t("aiAdd.choosePhoto"))).toBeVisible();
    expect(textbox(t("aiAdd.sentence")).elements()).toHaveLength(0);
    expect(button(words.describe).elements()).toHaveLength(0);
    await page.getByRole("link", { name: t("aiAdd.otherMethod") }).click();
    await expect.element(button(words.photo)).toHaveAttribute("aria-selected", "true");
    expect(button(t("aiAdd.takePhoto")).elements()).toHaveLength(0);
  });

  test("Continue on Describe or dictate opens only the sentence, and going back keeps that choice", async () => {
    await show(<AiAddRoute />, { locale });
    await button(words.describe).click();
    await expect.element(button(words.describe)).toHaveAttribute("aria-selected", "true");
    await expect.element(button(words.photo)).toHaveAttribute("aria-selected", "false");
    await button(words.continue).click();
    await expect.element(textbox(t("aiAdd.sentence"))).toBeVisible();
    await expect.element(button(t("aiAdd.speak"))).toBeVisible();
    expect(button(t("aiAdd.takePhoto")).elements()).toHaveLength(0);
    await page.getByRole("link", { name: t("aiAdd.otherMethod") }).click();
    await expect.element(button(words.describe)).toHaveAttribute("aria-selected", "true");
    expect(textbox(t("aiAdd.sentence")).elements()).toHaveLength(0);
  });

  test("Continue on Enter by hand opens the manual form in place of this screen", async () => {
    await show(<AiAddRoute />, { locale });
    await button(words.byHand).click();
    await button(words.continue).click();
    expect(routerNavigations()).toEqual(["/medicines/new"]);
  });

  test("a problem on one step doesn't follow to the next", async () => {
    const { photos } = await show(<AiAddRoute />, { locale });
    photos.willPick("camera", "denied");
    await openPhoto();
    await button(t("aiAdd.takePhoto")).click();
    await expect.element(page.getByText(t("aiAdd.cameraDenied"))).toBeVisible();
    await page.getByRole("link", { name: t("aiAdd.otherMethod") }).click();
    await openDescribe();
    await expect.element(textbox(t("aiAdd.sentence"))).toBeVisible();
    expect(page.getByText(t("aiAdd.cameraDenied")).elements()).toHaveLength(0);
  });

  test("ADD-1: a box photo fills in the medicine, and Confirm adds it", async () => {
    const { client, photos } = await show(<AiAddRoute />, {
      locale,
      before: async (local) => local.ai.answer({ medicines: [read()] }),
    });
    photos.willPick("library", { base64: boxPhoto });
    await openPhoto();
    await button(t("aiAdd.choosePhoto")).click();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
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
        createdVia: "photo",
        schedules: [{ kind: "times", every: 1, unit: "day" }],
      },
    ]);
  });

  test("ADD-2: a typed sentence gives Losartana 50 mg, 1 pill at 08:00 and 20:00", async () => {
    const { client } = await show(<AiAddRoute />, {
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

  test("ADD-12: a draft matched in the catalog keeps its active ingredient and leaflet once confirmed", async () => {
    const { client } = await show(<AiAddRoute />, {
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
    const { client } = await show(<AiAddRoute />, {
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
    const { client, speech } = await show(<AiAddRoute />, {
      locale,
      speech: { reply: { transcript: sentence } },
      before: async (local) => local.ai.answer({ medicines: [read()] }),
    });
    await openDescribe();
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
    await show(<AiAddRoute />, { locale, speech: { supported: false } });
    await openDescribe();
    await expect.element(textbox(t("aiAdd.sentence"))).toBeVisible();
    expect(button(t("aiAdd.speak")).elements()).toHaveLength(0);
  });

  test("ADD-3: a refused microphone says so and leaves the sentence to type", async () => {
    await show(<AiAddRoute />, {
      locale,
      speech: { reply: { error: "permission_denied" } },
    });
    await openDescribe();
    await button(t("aiAdd.speak")).click();
    await expect.element(page.getByText(t("aiAdd.micDenied"))).toBeVisible();
    await expect.element(button(t("aiAdd.speak"))).toBeVisible();
  });

  test("ADD-4: a three-medicine prescription gives three drafts, and Confirm all adds them", async () => {
    const { client, photos } = await show(<AiAddRoute />, {
      locale,
      before: async (local) => local.ai.answer(prescription),
    });
    photos.willPick("camera", { base64: boxPhoto });
    await openPhoto();
    await button(t("aiAdd.takePhoto")).click();
    for (const name of ["Losartana", "Metformina", "Insulina"]) {
      await expect.element(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    expect(await client.listMedicines()).toEqual([]);
    await button(t("aiAdd.confirmAll")).click();
    await expect.poll(routerNavigations).toEqual(["back"]);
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
    const { client } = await show(<AiAddRoute />, {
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
    expect(routerNavigations()).toEqual([]);
    await confirmAndClose();
    expect((await client.listMedicines()).map(({ name }) => name).sort()).toEqual([
      "Insulina",
      "Losartana",
    ]);
  });

  test("ADD-5: a draft with no times marks the time, keeps Confirm off until one is set, and leaving adds nothing", async () => {
    const { client } = await show(<AiAddRoute />, {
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
    expect(routerNavigations()).toEqual([]);
  });

  test("ADD-5: an unread name stays empty and marked until it is typed", async () => {
    const { client } = await show(<AiAddRoute />, {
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
    const { client } = await show(<AiAddRoute />, {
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
    const { client, photos } = await show(<AiAddRoute />, { locale });
    photos.willPick("camera", "denied");
    await openPhoto();
    await button(t("aiAdd.takePhoto")).click();
    await expect.element(page.getByText(t("aiAdd.cameraDenied"))).toBeVisible();
    client.ai.answer({ medicines: [] });
    photos.willPick("library", { base64: boxPhoto });
    await button(t("aiAdd.choosePhoto")).click();
    await expect.element(page.getByText(t("aiAdd.nothingFound"))).toBeVisible();
    expect(page.getByText(t("aiAdd.cameraDenied")).elements()).toHaveLength(0);
  });

  test("ADD-6: past the monthly limit it says when the limit resets, and Enter by hand opens the form", async () => {
    await show(<AiAddRoute />, { locale, before: async (local) => local.ai.limitTo(0) });
    await typeSentence();
    await expect.element(page.getByText(words.limit)).toBeVisible();
    await button(words.byHand).click();
    expect(routerNavigations()).toEqual(["/medicines/new"]);
  });
});

describe.each(["en", "pt-BR"] as const)("the notice before the first AI use (%s)", (locale) => {
  const { show } = useTestScreen();
  const t = translator(locale);
  const notice = () => page.getByRole("alertdialog", { name: t("aiNotice.title") });

  test("SET-6: asks before the first draft, remembers Continue, and later uses go straight through", async () => {
    const { photos, firstRun } = await show(<AiAddRoute />, {
      locale,
      aiNoticeSeen: false,
      before: async (local) => local.ai.answer({ medicines: [] }, { medicines: [read()] }),
    });
    photos.willPick("library", { base64: boxPhoto });
    await button(t("aiAdd.describe")).click();
    await button(t("aiAdd.continue")).click();
    await textbox(t("aiAdd.sentence")).fill(sentence);
    await button(t("aiAdd.continue")).click();
    await expect.element(notice().getByRole("paragraph")).toHaveTextContent(t("aiNotice.detail"));
    await notice()
      .getByRole("button", { name: t("account.cancel") })
      .click();
    await expect.element(notice()).not.toBeInTheDocument();
    expect(page.getByText(t("aiAdd.nothingFound")).elements()).toHaveLength(0);
    expect(firstRun.aiNoticeSeen()).toBe(false);

    await button(t("aiAdd.continue")).click();
    await notice()
      .getByRole("button", { name: t("aiNotice.continue") })
      .click();
    await expect.element(page.getByText(t("aiAdd.nothingFound"))).toBeVisible();
    expect(firstRun.aiNoticeSeen()).toBe(true);

    await page.getByRole("link", { name: t("aiAdd.otherMethod") }).click();
    await button(t("aiAdd.photo")).click();
    await button(t("aiAdd.continue")).click();
    await button(t("aiAdd.choosePhoto")).click();
    await expect.element(textbox(t("medicineForm.name"))).toHaveValue("Losartana");
    expect(notice().elements()).toHaveLength(0);
  });

  test("SET-6: the notice opens the Privacy Policy before a photo is taken", async () => {
    const { photos, firstRun } = await show(<AiAddRoute />, { locale, aiNoticeSeen: false });
    photos.willPick("camera", { base64: boxPhoto });
    await button(t("aiAdd.continue")).click();
    await button(t("aiAdd.takePhoto")).click();
    await notice()
      .getByRole("button", { name: t("aiNotice.privacy") })
      .click();
    expect(routerNavigations()).toEqual(["/privacy"]);
    expect(firstRun.aiNoticeSeen()).toBe(false);
    expect(page.getByText(t("aiAdd.reading")).elements()).toHaveLength(0);
  });
});
