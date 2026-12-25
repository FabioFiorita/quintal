import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField, pickerSheet, systemDialog } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { TreatmentLimitScreen } from "./screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const save = () => page.getByRole("button", { name: "Save" }).click();

function addAmoxicilina(client: LocalCapshugClient, changes: Partial<CreateMedicine> = {}) {
  return client.createMedicine({
    id: medicineId,
    name: "Amoxicilina",
    form: "capsule",
    stock: 21,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
    ...changes,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a medicine's treatment limit", () => {
  const { show } = useTestScreen();

  test("a conflicting treatment limit shows the newer end date before a retry", async () => {
    const { client } = await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      before: (local) => addAmoxicilina(local),
    });
    const field = textbox("Stop when this many are left (optional)");
    await field.fill("2");
    const courseEndsAt = new Date(2026, 11, 11).toISOString();
    await client.setCourseEnd(medicineId, { courseEndsAt, courseEndsAtStock: null });
    await save();
    await expect.element(pickerField("Last day of treatment (optional)")).toHaveValue("2026-12-10");
    await field.fill("1");
    await save();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(await client.listMedicines()).toMatchObject([{ courseEndsAt, courseEndsAtStock: 1 }]);
  });

  test("LIF-5 and LIF-6: ends after a last day or at an amount left, then closes", async () => {
    const { client } = await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      before: (local) => addAmoxicilina(local),
    });
    const lastDay = pickerField("Last day of treatment (optional)");
    await expect.element(lastDay).toHaveTextContent("Choose a date");
    await expect.element(page.getByRole("button", { name: "Clear date" })).not.toBeInTheDocument();
    await pick(lastDay, "2026-12-10");
    await expect.element(lastDay).toHaveValue("2026-12-10");
    await textbox("Stop when this many are left (optional)").fill("0");
    await save();
    await expect.poll(routerNavigations).toEqual(["back"]);
    const [made] = await client.listMedicines();
    expect(made?.courseEndsAtStock).toBe(0);
    expect(new Date(made?.courseEndsAt ?? "").toLocaleDateString("en-CA")).toBe("2026-12-11");
  });

  test("another person's last day ends at midnight on their own clock", async () => {
    const { client } = await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      timeZone: () => "America/Sao_Paulo",
      before: async (local) => {
        const mother = await local.createPerson({
          id: local.newId(),
          name: "Mãe",
          timeZone: "America/New_York",
        });
        await addAmoxicilina(local, { personId: mother.id });
      },
    });
    await pick(pickerField("Last day of treatment (optional)"), "2026-12-10");
    await save();
    await expect
      .poll(() => client.listMedicines())
      .toMatchObject([{ courseEndsAt: "2026-12-11T05:00:00.000Z" }]);
  });

  test("starts from the limit already set, and clearing it removes it", async () => {
    const { client } = await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      before: (local) =>
        addAmoxicilina(local, { courseEndsAt: new Date(2026, 11, 11).toISOString() }),
    });
    const lastDay = pickerField("Last day of treatment (optional)");
    await expect.element(lastDay).toHaveValue("2026-12-10");
    await page.getByRole("button", { name: "Clear date" }).click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await save();
    await expect.poll(async () => (await client.listMedicines())[0]?.courseEndsAt).toBeNull();
  });

  test("refuses a day already gone, and offers the amount only when the stock is counted", async () => {
    await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      before: (local) => addAmoxicilina(local, { stock: null }),
    });
    await expect.element(page.getByRole("textbox", { name: /^Stop when/ })).not.toBeInTheDocument();
    await pick(pickerField("Last day of treatment (optional)"), "2026-12-01");
    await save();
    await expect.element(page.getByText("Choose today or a later day.")).toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });

  test("on iPhone, one tap on the last day then Save keeps the treatment going", async () => {
    const { client } = await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      before: (local) => addAmoxicilina(local),
    });
    const lastDay = page.getByRole("button", { name: "Last day of treatment (optional)" });
    await lastDay.click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await save();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect((await client.listMedicines())[0]?.courseEndsAt).toBeNull();
  });

  test("on iPhone, an empty last day opens in a sheet that closes with its × alone, and only Done sets it", async () => {
    const { client } = await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      before: (local) => addAmoxicilina(local),
    });
    const lastDay = pickerField("Last day of treatment (optional)");
    await lastDay.click();
    const sheet = pickerSheet();
    await expect
      .element(sheet.getByRole("heading"))
      .toHaveTextContent("Last day of treatment (optional)");
    await sheet.getByLabelText("Last day of treatment (optional)").fill("2026-12-10");
    await expect.element(sheet.getByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    await sheet.getByRole("button", { name: "Close" }).last().click();
    await expect.element(sheet).not.toBeInTheDocument();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await lastDay.click();
    await expect
      .element(sheet.getByLabelText("Last day of treatment (optional)"))
      .toHaveValue("2026-12-04");
    await sheet.getByLabelText("Last day of treatment (optional)").fill("2026-12-10");
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect.element(lastDay).toHaveValue("2026-12-10");
    await save();
    await expect.poll(routerNavigations).toEqual(["back"]);
    const [made] = await client.listMedicines();
    expect(new Date(made?.courseEndsAt ?? "").toLocaleDateString("en-CA")).toBe("2026-12-11");
  });

  test("on Android in Portuguese, the amount is asked in the medicine's unit, Cancel sets no day and the last day clears", async () => {
    setPlatform("android");
    await show(<TreatmentLimitScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (local) => addAmoxicilina(local, { form: "liquid", stock: 100 }),
    });
    await expect.element(textbox("Parar quando restar, em mL (opcional)")).toBeInTheDocument();
    const lastDay = pickerField("Último dia do tratamento (opcional)");
    await expect.element(lastDay).toHaveTextContent("Escolher data");
    await lastDay.click();
    await systemDialog().getByRole("button", { name: "Cancel" }).click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Escolher data");
    await pick(lastDay, "2026-12-01");
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "1 de dez. de 2026");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect.element(page.getByText("Escolha hoje ou uma data futura.")).toBeVisible();
    await page.getByRole("button", { name: "Limpar data" }).click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Escolher data");
  });
});
