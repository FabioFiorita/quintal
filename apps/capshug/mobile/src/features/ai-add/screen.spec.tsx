import { messageRead, read } from "@capshug/contracts/testing";
import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
import { translator } from "@capshug/i18n";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { CapshugSandbox } from "@capshug/client/sandbox";
import AccountRoute from "../../app/account/index.tsx";
import ChooseRoute from "../../app/medicines/add/index.tsx";
import DescribeRoute from "../../app/medicines/add/describe.tsx";
import PhotoRoute from "../../app/medicines/add/photo.tsx";
import ReviewRoute from "../../app/medicines/add/review.tsx";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "./flow.tsx";

const sentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";
const boxPhoto = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U";

const prescription = messageRead([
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
]);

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

const t = translator("en");
const photoWay = "Photo of box or prescription";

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

describe("adding a medicine with AI on the phone", () => {
  const { show, leave } = useTestScreen();

  async function readPhoto({ photos }: Awaited<ReturnType<typeof show>>) {
    photos.willPick("library", { base64: boxPhoto });
    await button(t("aiAdd.choosePhoto")).click();
  }

  async function confirmAndClose() {
    await button(t("aiAdd.confirm")).click();
    await expect.poll(routerNavigations).toEqual(closed);
  }

  test.each([
    [photoWay, "/medicines/add/photo"],
    ["Describe or dictate", "/medicines/add/describe"],
  ] as const)("Continue on %s opens that way as its own screen", async (method, screen) => {
    await show(chooser);
    await button(method).click();
    await expect.element(button(method)).toHaveAttribute("aria-selected", "true");
    await button("Continue").click();
    expect(routerNavigations()).toEqual([screen]);
  });

  test("ADD-1: a box photo fills in the medicine, and Confirm adds it", async () => {
    const { client, photos } = await show(photoStep, {
      before: async (local) => local.ai.answer(messageRead([read({ boxSize: 30 })])),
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

  test("ADD-4: a three-medicine prescription gives three drafts, and Confirm all adds them", async () => {
    const { client, photos } = await show(photoStep, {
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

  test("ADD-4: a closed card says the days, the breaks, the amount and the last day it read", async () => {
    const shown = await show(photoStep, {
      before: async (local) =>
        await local.ai.answer(
          messageRead([
            read({
              name: "Alendronato",
              strength: "70 mg",
              times: ["08:00"],
              repeats: { every: 1, unit: "week", weekdays: [1], daysOn: null, daysOff: null },
            }),
            read({
              name: "Selene",
              strength: null,
              times: ["21:00"],
              repeats: { every: 1, unit: "day", weekdays: [], daysOn: 21, daysOff: 7 },
            }),
            read({ name: "Prednisona", times: ["08:00"], amount: 2, courseDays: 5 }),
            read({ name: "Dipirona", strength: "1 g", times: [], asNeeded: true }),
          ]),
        ),
    });
    await readPhoto(shown);
    for (const fact of [
      "70 mg, 1 pill",
      "Every week on Mon at 8:00 AM",
      "Every day, 21 days on and 7 off at 9:00 PM",
      "50 mg, 2 pills",
      "Last day: Dec 8, 2026",
      "As needed",
    ]) {
      await expect.element(page.getByText(fact, { exact: true })).toBeVisible();
    }
  });

  test("ADD-4: one draft can be removed and another confirmed on its own", async () => {
    const shown = await show(photoStep, {
      before: async (local) => local.ai.answer(prescription),
    });
    const { client } = shown;
    await readPhoto(shown);
    await button(t("aiAdd.remove", { name: "Metformina" })).click();
    await button(t("aiAdd.confirmName", { name: "Insulina" })).click();
    await expect
      .poll(async () => (await client.listMedicines()).map(({ name }) => name))
      .toEqual(["Insulina"]);
    await expect.element(page.getByRole("heading", { name: "Insulina" })).not.toBeInTheDocument();
    await expect.element(page.getByRole("heading", { name: "Losartana" })).toBeVisible();
    expect(routerNavigations()).toEqual(["/medicines/add/review"]);
    await confirmAndClose();
    expect((await client.listMedicines()).map(({ name }) => name).sort()).toEqual([
      "Insulina",
      "Losartana",
    ]);
  });

  test("confirmed one by one, a medicine due today keeps Today open after one that isn't", async () => {
    const shown = await show(photoStep, {
      timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
      before: async (local) =>
        await local.ai.answer(
          messageRead([read({ times: ["23:00"] }), read({ name: "Metformina", times: ["00:01"] })]),
        ),
    });
    await readPhoto(shown);
    await button(t("aiAdd.confirmName", { name: "Losartana" })).click();
    await expect.poll(() => shown.client.listMedicines()).toHaveLength(1);
    await confirmAndClose();
    expect(await shown.client.listMedicines()).toHaveLength(2);
  });

  test("ADD-5: a draft with no times opens without errors, Confirm marks the time and saves nothing, and leaving adds nothing", async () => {
    const shown = await show(photoStep, {
      before: async (local) => local.ai.answer(messageRead([read({ times: [] })])),
    });
    const { client } = shown;
    await readPhoto(shown);
    const time = pickerField(t("schedule.timeNumber", { number: 1 }));
    await expect.element(time).toHaveTextContent("Add a time");
    expect(page.getByText(t("schedule.missingTime")).elements()).toHaveLength(0);
    await button(t("aiAdd.confirm")).click();
    await expect.element(page.getByText(t("schedule.missingTime"))).toBeVisible();
    await expect.element(page.getByText(t("medicineForm.checkFields"))).toBeVisible();
    await pick(time, "09:00");
    await expect.element(page.getByText(t("schedule.missingTime"))).not.toBeInTheDocument();
    await expect.element(page.getByText(t("medicineForm.checkFields"))).not.toBeInTheDocument();
    leave();
    expect(await client.listMedicines()).toEqual([]);
    expect(routerNavigations()).toEqual(["/medicines/add/review"]);
  });

  test("ADD-5: Confirm all saves none while one is unfinished, and marks only what was confirmed", async () => {
    const shown = await show(photoStep, {
      before: async (local) =>
        await local.ai.answer(
          messageRead([
            read(),
            read({ name: "Metformina", times: [] }),
            read({ name: "Insulina", amount: null }),
          ]),
        ),
    });
    const { client } = shown;
    await readPhoto(shown);
    await button(t("aiAdd.confirmName", { name: "Metformina" })).click();
    await expect.element(page.getByText(t("schedule.missingTime"))).toBeVisible();
    const missingDose = page.getByText(/^Enter the dose as a number/);
    expect(missingDose.elements()).toHaveLength(0);
    await button(t("aiAdd.confirmAll")).click();
    await expect.element(missingDose.first()).toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
    await button(t("aiAdd.confirmName", { name: "Losartana" })).click();
    await expect
      .poll(async () => (await client.listMedicines()).map(({ name }) => name))
      .toEqual(["Losartana"]);
  });
});

describe("asking before the first AI use", () => {
  const { show } = useTestScreen();
  const notice = () => page.getByRole("alertdialog", { name: t("aiConsent.title") });
  const notAllowed = { enabled: true, consented: false };

  function countDrafts(local: CapshugSandbox, sent: unknown[]) {
    const draftMedicines = local.draftMedicines.bind(local);
    local.draftMedicines = (input, permission) => {
      sent.push(input);
      return draftMedicines(input, permission);
    };
  }

  test("SET-6: the question opens the Privacy Policy before a photo is taken", async () => {
    const sent: unknown[] = [];
    const { photos, aiChoice } = await show(photoStep, {
      aiChoice: notAllowed,
      before: async (local) => countDrafts(local, sent),
    });
    photos.willPick("camera", { base64: boxPhoto });
    await button(t("aiAdd.takePhoto")).click();
    await notice()
      .getByRole("button", { name: t("aiConsent.privacy") })
      .click();
    expect(routerNavigations()).toEqual(["/medicines/add/privacy"]);
    expect(aiChoice.current()).toEqual(notAllowed);
    expect(sent).toEqual([]);
    expect(page.getByText(t("aiAdd.readingPhoto")).elements()).toHaveLength(0);
  });
});

describe("AI features in Account", () => {
  const { show } = useTestScreen();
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
    );
    await expect.element(aiFeatures()).toBeChecked();
    await expect.element(button(photoWay)).toBeVisible();

    await aiFeatures().click();
    await expect.element(aiFeatures()).not.toBeChecked();
    await expect.element(textbox(t("medicineForm.name"))).toBeVisible();
    expect(button(photoWay).elements()).toHaveLength(0);
    expect(aiChoice.current()).toEqual({ enabled: false, consented: false });

    await aiFeatures().click();
    await expect.element(button(photoWay)).toBeVisible();
    expect(aiChoice.current()).toEqual({ enabled: true, consented: false });
    await textbox(t("medicineChat.message")).fill(sentence);
    await button(t("medicineChat.send")).click();
    await expect
      .element(page.getByRole("alertdialog", { name: t("aiConsent.title") }))
      .toBeVisible();
  });
});
