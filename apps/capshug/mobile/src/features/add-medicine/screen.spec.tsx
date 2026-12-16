import { CapshugApiError } from "@capshug/client";
import { scheduleErrorCodes } from "@capshug/contracts";
import { setUses24hourClock, setRegionCode } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import ManualRoute from "../../app/medicines/add/manual.tsx";
import { pick, pickerField, systemDialog } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";

const addByHand = (
  <AddMedicineFlow>
    <ManualRoute />
  </AddMedicineFlow>
);

const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const button = (name: string) => page.getByRole("button", { name, exact: true });

beforeEach(() => {
  setRegionCode("BR");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  setRegionCode("US");
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("adding a medicine by hand on the phone", () => {
  const { show } = useTestScreen();

  test("ADD-7 and SCH-2: three daily times in one block and a 7-day course, then it closes", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Amoxicilina");
    await button("Capsule").click();
    await textbox("Strength (optional)").fill("500 mg");
    await textbox("How many do you have now? (optional)").fill("21");
    await button("Add a time").click();
    await button("Add a time").click();
    await expect.element(pickerField("Time 1")).toHaveValue("08:00");
    await expect.element(pickerField("Time 3")).toHaveValue("10:00");
    await pick(pickerField("Time 2"), "14:00");
    await pick(pickerField("Time 3"), "20:00");
    await pick(pickerField("Last day of treatment (optional)"), "2026-12-10");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    const [made] = await client.listMedicines();
    expect(made).toMatchObject({
      name: "Amoxicilina",
      form: "capsule",
      strength: "500 mg",
      stock: 21,
      schedules: [
        {
          kind: "times",
          startsOn: "2026-12-04",
          every: 1,
          unit: "day",
          times: [
            { time: "08:00", amount: 1 },
            { time: "14:00", amount: 1 },
            { time: "20:00", amount: 1 },
          ],
        },
      ],
    });
    expect(new Date(made?.courseEndsAt ?? "").toLocaleDateString("en-CA")).toBe("2026-12-11");
  });

  test("Add stays pinned below the fields, where a long form or the keyboard can't hide it", async () => {
    await show(addByHand);
    const pinned = page.getByTestId("keyboard-sticky");
    await expect.element(pinned.getByRole("button", { name: "Add", exact: true })).toBeVisible();
    expect(
      page
        .getByTestId("keyboard-aware-scroll")
        .getByRole("button", { name: "Add", exact: true })
        .elements(),
    ).toHaveLength(0);
  });

  test("ADD-8: choosing Liquid asks for the dose and the stock in mL", async () => {
    await show(addByHand);
    await expect.element(page.getByText("Dose", { exact: true })).toBeVisible();
    await button("Liquid").click();
    await expect.element(page.getByText("Dose in mL", { exact: true })).toBeVisible();
    await expect
      .element(textbox("How much do you have now, in mL? (optional)"))
      .toBeInTheDocument();
  });

  test("ADD-9 and STK-7: a chosen color, and an empty stock that isn't counted", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Dipirona");
    await page.getByRole("button", { name: "Red", exact: true }).click();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(await client.listMedicines()).toMatchObject([
      { name: "Dipirona", color: "red", stock: null, schedules: [{ kind: "as_needed" }] },
    ]);
  });

  test("STK-7: the full box fills how many you have now, and 14 left from a box of 30 saves both", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    const box = textbox("How many come in a full box? (optional)");
    const now = textbox("How many do you have now? (optional)");
    await box.fill("30");
    await expect.element(now).toHaveValue("30");
    await now.fill("14");
    await box.fill("20");
    await expect.element(now).toHaveValue("14");
    await box.fill("30");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(await client.listMedicines()).toMatchObject([{ stock: 14, boxSize: 30 }]);
  });

  test("STK-7: in Portuguese, a new box needs nothing else typed", async () => {
    const { client } = await show(addByHand, { locale: "pt-BR" });
    await textbox("Nome").fill("Losartana");
    await textbox("Quantos vêm na caixa? (opcional)").fill("30");
    await expect.element(textbox("Quantos você tem agora? (opcional)")).toHaveValue("30");
    await button("Adicionar").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(await client.listMedicines()).toMatchObject([{ stock: 30, boxSize: 30 }]);
  });

  test("STK-7: a box of 0 or a word says what to fix, and sends nothing", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    await textbox("How many come in a full box? (optional)").fill("0");
    await button("Add").click();
    await expect
      .element(page.getByText("Enter how many come in a full box as a number, or leave it empty."))
      .toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
  });

  test("ADD-12: a US phone saves the selected RxTerms name and ingredient without a Brazilian leaflet", async () => {
    setRegionCode("US");
    const { client } = await show(addByHand);
    await textbox("Name").fill("Tyle");
    await button("Tylenol (Oral Pill)").click();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    const [made] = await client.listMedicines();
    expect(made).toMatchObject({
      name: "Tylenol (Oral Pill)",
      activeIngredient: "acetaminophen",
      catalogCode: "rxterms:1187315",
    });
    expect((await client.medicineInfo(made!.id)).leafletUrl).toBeNull();
  });

  test.each(["CA", "AU", "NZ", null])(
    "ADD-12: in %s a name stays free text without a catalog request",
    async (region) => {
      setRegionCode(region);
      const { client } = await show(addByHand);
      const asked = vi.spyOn(client, "catalogMedicines");
      await textbox("Name").fill("Tylenol");
      await button("As needed").click();
      await button("Add").click();
      await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
      expect(asked).not.toHaveBeenCalled();
      expect(await client.listMedicines()).toMatchObject([{ name: "Tylenol", catalogCode: null }]);
    },
  );

  test("ADD-12: Anvisa names show under Name as it is typed; one tap fills it, links its ingredient and closes the list", async () => {
    const { client } = await show(addByHand);
    const asked = vi.spyOn(client, "catalogMedicines");
    const dipirona = button("Dipirona Sódica");
    await textbox("Name").fill("d");
    await expect.poll(() => asked.mock.results.length).toBe(1);
    await expect(asked.mock.results[0]?.value).resolves.toEqual({ medicines: [] });
    await expect.element(dipirona).not.toBeInTheDocument();
    await textbox("Name").fill("Dipi");
    await expect.element(dipirona).toBeVisible();
    await expect.element(button("Novalgina")).not.toBeInTheDocument();
    await dipirona.click();
    await expect.element(textbox("Name")).toHaveValue("Dipirona Sódica");
    await expect.element(dipirona).not.toBeInTheDocument();
    await expect
      .element(page.getByText("Active ingredient: dipirona monoidratada", { exact: true }))
      .toBeVisible();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(await client.listMedicines()).toMatchObject([
      {
        name: "Dipirona Sódica",
        activeIngredient: "dipirona monoidratada",
        catalogCode: "105730313",
      },
    ]);
  });

  test("ADD-12: while the name is typed, the first two Anvisa names stay in sight above the keyboard and Add", async () => {
    const { client } = await show(addByHand);
    const names = [
      "Losacoron",
      "Losartana Potássica",
      "Losartana Potássica + Hidroclorotiazida",
      "Losartec",
      "Losartana Potássica Pharlab",
    ];
    vi.spyOn(client, "catalogMedicines").mockResolvedValue({
      medicines: names.map((name, index) => ({
        name,
        activeIngredient: "losartana potássica",
        catalogCode: `10392021${index}`,
      })),
    });
    const room = () =>
      Number(
        page
          .getByTestId("keyboard-aware-scroll")
          .element()
          .getAttribute("data-keyboard-bottom-offset"),
      );
    await expect.element(textbox("Name")).toBeVisible();
    const withoutNames = room();
    await textbox("Name").fill("Losa");
    await expect.element(button("Losartana Potássica Pharlab")).toBeVisible();
    const top = (name: string) => button(name).element().getBoundingClientRect().top;
    const twoNames = top("Losartana Potássica + Hidroclorotiazida") - top("Losacoron");
    await expect.poll(() => room() - withoutNames).toBeGreaterThanOrEqual(twoNames);
    expect(room() - withoutNames).toBeLessThan(twoNames + 20);
    await button("Losacoron").click();
    await expect.poll(room).toBe(withoutNames);
  });

  test("ADD-12: a name changed after choosing a suggestion, or one Anvisa doesn't know, saves as typed", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Omep");
    await button("Omeprazol").click();
    await textbox("Name").fill("Omeprazol manipulado");
    await expect.element(page.getByText("Active ingredient: omeprazol")).not.toBeInTheDocument();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(await client.listMedicines()).toMatchObject([
      { name: "Omeprazol manipulado", activeIngredient: null, catalogCode: null },
    ]);
  });

  test("ADD-12: offline the name is typed without a list or a problem, and a name Anvisa doesn't know saves as typed", async () => {
    const { client } = await show(addByHand);
    const asked = vi.spyOn(client, "catalogMedicines");
    await expect.element(textbox("Name")).toBeVisible();
    onlineManager.setOnline(false);
    await textbox("Name").fill("Dipi");
    await expect.element(textbox("Name")).toHaveValue("Dipi");
    await expect.element(button("Dipirona Sódica")).not.toBeInTheDocument();
    expect(asked).not.toHaveBeenCalled();
    onlineManager.setOnline(true);
    await expect.element(button("Dipirona Sódica")).toBeVisible();
    await textbox("Name").fill("Chá de camomila");
    await expect.element(button("Dipirona Sódica")).not.toBeInTheDocument();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect(await client.listMedicines()).toMatchObject([
      { name: "Chá de camomila", activeIngredient: null, catalogCode: null },
    ]);
    expect(page.getByRole("alert").elements()).toEqual([]);
  });

  test("SCH-8, SCH-12 and SCH-13: Monday, Wednesday and Friday plus a labelled schedule that starts tomorrow", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Metotrexato");
    await button("week").click();
    for (const day of ["Mon", "Wed", "Fri"]) {
      await page.getByRole("checkbox", { name: day, exact: true }).click();
    }
    await pick(pickerField("Time 1"), "09:00");
    await button("Add another schedule").click();
    await button("As needed").nth(1).click();
    await expect.element(pickerField("Starts on").nth(1)).toHaveValue("2026-12-04");
    await pick(pickerField("Starts on").nth(1), "2026-12-05");
    await page.getByRole("textbox", { name: "Label (optional)" }).nth(1).fill("with breakfast");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]?.schedules).toMatchObject([
      { kind: "times", unit: "week", weekdays: [1, 3, 5], times: [{ time: "09:00" }] },
      { kind: "as_needed", startsOn: "2026-12-05", label: "with breakfast" },
    ]);
  });

  test("SCH-4 and SCH-3: every 8 hours from 06:00, two at a time", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Ibuprofeno");
    await button("Every few hours").click();
    await pick(pickerField("First dose at"), "06:00");
    await textbox("Dose").fill("2");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]?.schedules).toMatchObject([
      { kind: "interval", everyHours: 8, first: { time: "06:00", amount: 2 } },
    ]);
  });

  test("says what to fix next to each field, and sends nothing", async () => {
    const { client } = await show(addByHand);
    const created = vi.spyOn(client, "createMedicine");
    await button("Add a time").click();
    await textbox("Dose at time 1").fill("lots");
    await button("Add").click();
    await expect.element(page.getByText("Enter the medicine's name.")).toBeVisible();
    await expect.element(page.getByText("Enter the dose as a number, up to 1,000.")).toBeVisible();
    await textbox("Name").fill("Dipi");
    await button("Dipirona Sódica").click();
    await expect.element(page.getByText("Enter the medicine's name.")).not.toBeInTheDocument();
    await expect.element(page.getByText("Enter the dose as a number, up to 1,000.")).toBeVisible();
    await expect.element(page.getByText("Check the fields marked above.")).toBeVisible();
    await pick(pickerField("Time 2"), "08:00");
    await button("Add").click();
    await expect
      .element(page.getByText("Two doses are at the same time. Change one or remove it."))
      .toBeVisible();
    expect(created).not.toHaveBeenCalled();
    expect(routerNavigations()).toEqual([]);
  });

  test("a refused Save scrolls back to the first field with a problem and says to check the fields", async () => {
    const { client } = await show(addByHand);
    const created = vi.spyOn(client, "createMedicine");
    for (let more = 0; more < 4; more += 1) await button("Add another schedule").click();
    await textbox("Notes (optional)").fill("Take with water");
    await button("Add").click();
    await expect.element(page.getByText("Check the fields marked above.")).toBeVisible();
    await expect.element(textbox("Name")).toBeInViewport();
    await textbox("Name").fill("Dipi");
    await expect.element(page.getByText("Enter the medicine's name.")).not.toBeInTheDocument();
    await expect.element(page.getByText("Check the fields marked above.")).not.toBeInTheDocument();
    expect(created).not.toHaveBeenCalled();
  });

  test.each(scheduleErrorCodes)("words the server's %s plainly", async (code) => {
    const { client } = await show(addByHand, {
      before: async (local) =>
        local.failNext("createMedicine", new CapshugApiError(400, { error: code })),
    });
    await textbox("Name").fill("Losartana");
    await button("Add").click();
    const message = page.getByRole("alert").last();
    await expect.element(message).toBeVisible();
    expect(message.element().textContent).not.toBe("Something went wrong.");
    expect(message.element().textContent?.length).toBeGreaterThan(20);
    expect(await client.listMedicines()).toEqual([]);
    expect(routerNavigations()).toEqual([]);
  });

  test("offline, says saving needs a connection and keeps what was typed", async () => {
    const { client } = await show(addByHand);
    onlineManager.setOnline(false);
    await expect
      .element(page.getByText("You're offline. Saving a medicine needs a connection."))
      .toBeVisible();
    await textbox("Name").fill("Losartana");
    await button("Add").click();
    await expect
      .element(page.getByText("This change needs a connection. Try again when you're back online."))
      .toBeVisible();
    await expect.element(textbox("Name")).toHaveValue("Losartana");
    expect(await client.listMedicines()).toEqual([]);
  });

  test("SCH-2 on iPhone: an added time starts an hour after the one before, and one tap changes nothing", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    await button("Add a time").click();
    await expect.element(pickerField("Time 2")).toHaveValue("09:00");
    await pickerField("Time 2").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]?.schedules[0]).toMatchObject({
      times: [{ time: "08:00" }, { time: "09:00" }],
    });
  });

  test("on iPhone, an added time shows what it saves before anyone taps it", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    await pick(pickerField("Time 1"), "07:00");
    await button("Add a time").click();
    await expect.element(pickerField("Time 2")).toHaveValue("08:00");
    await pickerField("Time 2").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]?.schedules[0]).toMatchObject({
      times: [{ time: "07:00" }, { time: "08:00" }],
    });
  });

  test("ADD-8: an injection counts injections by default", async () => {
    const { client } = await show(addByHand);
    await expect.element(button("Units")).not.toBeInTheDocument();
    await textbox("Name").fill("Ozempic");
    await button("Injection").click();
    await expect.element(button("Injections")).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByText("Dose", { exact: true })).toBeVisible();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]).toMatchObject({ form: "injection", unit: "count" });
  });

  test("ADD-8: insulin asks for its dose and stock in units, and a form without that choice goes back to its own unit", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Lantus");
    await button("Injection").click();
    await button("Units").click();
    await expect.element(button("Units")).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByText("Dose in units", { exact: true })).toBeVisible();
    await button("Pill").click();
    await expect.element(button("Units")).not.toBeInTheDocument();
    await expect.element(page.getByText("Dose", { exact: true })).toBeVisible();
    await button("Injection").click();
    await button("Units").click();
    await textbox("How much do you have now, in units? (optional)").fill("300");
    await textbox("Dose at time 1").fill("10");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]).toMatchObject({
      form: "injection",
      unit: "iu",
      stock: 300,
      schedules: [{ times: [{ time: "08:00", amount: 10 }] }],
    });
  });

  test("ADD-8: in Portuguese, insulin counts in UI", async () => {
    const { client } = await show(addByHand, { locale: "pt-BR" });
    await textbox("Nome").fill("Lantus");
    await button("Injeção").click();
    await expect.element(button("Aplicações")).toHaveAttribute("aria-selected", "true");
    await button("UI").click();
    await expect.element(page.getByText("Dose em UI", { exact: true })).toBeVisible();
    await textbox("Quanto você tem agora, em UI? (opcional)").fill("300");
    await button("Adicionar").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]).toMatchObject({ unit: "iu", stock: 300 });
  });

  test("in Portuguese, a cream's schedules ask when to use it", async () => {
    await show(addByHand, { locale: "pt-BR" });
    await expect.element(page.getByText("Quando tomar", { exact: true })).toBeVisible();
    await button("Creme").click();
    await expect.element(page.getByText("Quando usar", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Quando tomar", { exact: true })).not.toBeInTheDocument();
    await page.getByRole("switch", { name: "Fazer pausas" }).click();
    await expect.element(textbox("Dias usando")).toBeVisible();
  });

  test("on iPhone, one tap on the last day of treatment sets nothing", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    const lastDay = page.getByRole("button", { name: "Last day of treatment (optional)" });
    await lastDay.click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]?.courseEndsAt).toBeNull();
  });

  test("in Portuguese, with an evening time, a decimal comma and a time added after it", async () => {
    const { client } = await show(addByHand, { locale: "pt-BR" });
    await textbox("Nome").fill("Xarope");
    await button("Líquido").click();
    await expect.element(page.getByText("Dose em mL", { exact: true })).toBeVisible();
    await pick(pickerField("Horário 1"), "20:00");
    await textbox("Dose do horário 1").fill("7,5");
    await button("Adicionar um horário").click();
    await expect.element(pickerField("Horário 2")).toHaveValue("21:00");
    await expect.element(textbox("Dose do horário 2")).toHaveValue("7,5");
    await button("Adicionar").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    expect((await client.listMedicines())[0]).toMatchObject({
      form: "liquid",
      unit: "ml",
      schedules: [
        {
          times: [
            { time: "20:00", amount: 7.5 },
            { time: "21:00", amount: 7.5 },
          ],
        },
      ],
    });
  });

  test("on Android, times show as the phone is set and the last day stays empty after Cancel", async () => {
    setPlatform("android");
    const { client } = await show(addByHand);
    await textbox("Name").fill("Amoxicilina");
    await expect.element(pickerField("Time 1")).toHaveAttribute("aria-valuetext", "8:00 AM");
    await button("Add a time").click();
    await expect.element(pickerField("Time 2")).toHaveAttribute("aria-valuetext", "9:00 AM");
    await pick(pickerField("Time 2"), "14:00");
    await expect.element(pickerField("Time 2")).toHaveAttribute("aria-valuetext", "2:00 PM");
    const lastDay = pickerField("Last day of treatment (optional)");
    await lastDay.click();
    await systemDialog().getByRole("button", { name: "Cancel" }).click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await pick(lastDay, "2026-12-10");
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Dec 10, 2026");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(["navigation.goBack"]);
    const [made] = await client.listMedicines();
    expect(made?.schedules[0]).toMatchObject({ times: [{ time: "08:00" }, { time: "14:00" }] });
    expect(new Date(made?.courseEndsAt ?? "").toLocaleDateString("en-CA")).toBe("2026-12-11");
  });

  test("on Android in Portuguese with the phone on 24 hours, times show in 24 hours", async () => {
    setPlatform("android");
    setUses24hourClock(true);
    await show(addByHand, { locale: "pt-BR" });
    await expect.element(pickerField("Horário 1")).toHaveAttribute("aria-valuetext", "08:00");
    await pick(pickerField("Horário 1"), "20:00");
    await expect.element(pickerField("Horário 1")).toHaveAttribute("aria-valuetext", "20:00");
  });
});
