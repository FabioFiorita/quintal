import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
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

const closes = ["navigation.goBack"];
const closesToMedicines = ["navigation.goBack", "/(tabs)/(medicines)/medicines"];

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
    await textbox("How many are left? (optional)").fill("21");
    await button("Add a time").click();
    await button("Add a time").click();
    await expect.element(pickerField("Time 1")).toHaveValue("08:00");
    await expect.element(pickerField("Time 3")).toHaveValue("10:00");
    await pick(pickerField("Time 2"), "14:00");
    await pick(pickerField("Time 3"), "20:00");
    await pick(pickerField("Last day of treatment (optional)"), "2026-12-10");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closes);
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

  test.each([
    { due: "later today", choose: () => pick(pickerField("Time 1"), "23:00"), goes: closes },
    {
      due: "from tomorrow",
      choose: () => pick(pickerField("Starts on"), "2026-12-05"),
      goes: closesToMedicines,
    },
    { due: "only as needed", choose: () => button("As needed").click(), goes: closesToMedicines },
  ])("a medicine due $due closes to where it shows", async ({ choose, goes }) => {
    await show(addByHand, { timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone });
    await textbox("Name").fill("Losartana");
    await choose();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(goes);
  });

  test("STK-7: the full box fills how many you have now, and 14 left from a box of 30 saves both", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    const box = textbox("How many come in a full box? (optional)");
    const now = textbox("How many are left? (optional)");
    await box.fill("30");
    await expect.element(now).toHaveValue("30");
    await now.fill("14");
    await box.fill("20");
    await expect.element(now).toHaveValue("14");
    await box.fill("30");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    expect(await client.listMedicines()).toMatchObject([{ stock: 14, boxSize: 30 }]);
  });

  test("ADD-12: a US phone saves the selected RxTerms name and ingredient without a Brazilian leaflet", async () => {
    setRegionCode("US");
    const { client } = await show(addByHand);
    await textbox("Name").fill("Tyle");
    await button("Tylenol (Oral Pill)").click();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    const [made] = await client.listMedicines();
    expect(made).toMatchObject({
      name: "Tylenol (Oral Pill)",
      activeIngredient: "acetaminophen",
      catalogCode: "rxterms:1187315",
    });
    expect((await client.medicineInfo(made!.id)).leafletUrl).toBeNull();
  });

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
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    expect(await client.listMedicines()).toMatchObject([
      {
        name: "Dipirona Sódica",
        activeIngredient: "dipirona monoidratada",
        catalogCode: "105730313",
      },
    ]);
  });

  test("ADD-12: a name changed after choosing a suggestion, or one Anvisa doesn't know, saves as typed", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Omep");
    await button("Omeprazol").click();
    await textbox("Name").fill("Omeprazol manipulado");
    await expect.element(page.getByText("Active ingredient: omeprazol")).not.toBeInTheDocument();
    await button("As needed").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    expect(await client.listMedicines()).toMatchObject([
      { name: "Omeprazol manipulado", activeIngredient: null, catalogCode: null },
    ]);
  });

  test("SCH-2 and SCH-13: removing a time or a schedule removes that one, not the last", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Metformina");
    await button("Add another schedule").click();
    await button("As needed").first().click();
    await button("Remove schedule 1").click();
    await button("Add a time").click();
    await pick(pickerField("Time 2"), "20:00");
    await button("Remove time 1").click();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closes);
    expect((await client.listMedicines())[0]?.schedules).toMatchObject([
      { kind: "times", times: [{ time: "20:00" }] },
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

  test("a refused Save scrolls back to the first field with a problem", async () => {
    await show(addByHand);
    for (let more = 0; more < 4; more += 1) await button("Add another schedule").click();
    await button("Add").click();
    await expect.element(page.getByText("Check the fields marked above.")).toBeVisible();
    await expect.element(textbox("Name")).toBeInViewport();
  });

  test("saving again after the reply was lost keeps one medicine", async () => {
    const { client } = await show(addByHand);
    const create = client.createMedicine.bind(client);
    vi.spyOn(client, "createMedicine").mockImplementationOnce(async (medicine) => {
      await create(medicine);
      throw new TypeError("offline");
    });
    await textbox("Name").fill("Losartana");
    await button("Add").click();
    await expect.element(page.getByRole("alert")).toBeVisible();
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    expect(await client.listMedicines()).toHaveLength(1);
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
    await textbox("How much is left, in units? (optional)").fill("300");
    await textbox("Dose at time 1").fill("10");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    expect((await client.listMedicines())[0]).toMatchObject({
      form: "injection",
      unit: "iu",
      stock: 300,
      schedules: [{ times: [{ time: "08:00", amount: 10 }] }],
    });
  });

  test("on iPhone, one tap on the last day of treatment sets nothing", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Losartana");
    const lastDay = page.getByRole("button", { name: "Last day of treatment (optional)" });
    await lastDay.click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    expect((await client.listMedicines())[0]?.courseEndsAt).toBeNull();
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
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    const [made] = await client.listMedicines();
    expect(made?.schedules[0]).toMatchObject({ times: [{ time: "08:00" }, { time: "14:00" }] });
    expect(new Date(made?.courseEndsAt ?? "").toLocaleDateString("en-CA")).toBe("2026-12-11");
  });
});
