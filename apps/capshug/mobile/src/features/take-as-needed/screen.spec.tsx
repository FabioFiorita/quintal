import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { TakeAsNeededScreen } from "./screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = "2026-12-04";
const medicineId = "00000000-0000-4000-8000-0000000000bb";

function at(hours: number, minutes = 0) {
  return new Date(2026, 11, 4, hours, minutes);
}

const minuteOf = (instant: Date) => expect.stringMatching(instant.toISOString().slice(0, 16));

function dipirona(client: LocalCapshugClient, medicine: Partial<CreateMedicine> = {}) {
  return client.createMedicine({
    id: medicineId,
    name: "Dipirona",
    form: "pill",
    stock: 10,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
    ...medicine,
  });
}

async function stock(client: LocalCapshugClient) {
  return (await client.listMedicines()).find(({ id }) => id === medicineId)?.stock;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(10));
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Take screen for a medicine taken when needed", () => {
  const { show } = useTestScreen();

  test("SCH-11: asks how many, records them taken now, and the stock drops by that many", async () => {
    const { client } = await show(<TakeAsNeededScreen medicineId={medicineId} />, {
      timeZone: () => timeZone,
      before: (client) => dipirona(client),
    });
    await expect.element(page.getByText("Dipirona")).toBeVisible();
    const amount = page.getByRole("textbox", { name: "How many did you take?" });
    await expect.element(amount).toHaveValue("1");
    await amount.fill("2");
    const answer = client.holdNext("takeAsNeeded");
    await page.getByRole("button", { name: "Take" }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect
      .poll(async () => (await client.day(today)).done)
      .toMatchObject([
        { source: "as_needed", status: "taken", amount: 2, takenAt: minuteOf(at(10)) },
      ]);
    expect(await stock(client)).toBe(8);
  });

  test("offline, the dose is kept on the phone, the screen closes, and it's sent back online", async () => {
    const { client } = await show(<TakeAsNeededScreen medicineId={medicineId} />, {
      timeZone: () => timeZone,
      before: (client) => dipirona(client),
    });
    await expect
      .element(page.getByRole("textbox", { name: "How many did you take?" }))
      .toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Take" }).click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    expect((await client.day(today)).done).toEqual([]);
    vi.setSystemTime(at(10, 40));
    onlineManager.setOnline(true);
    await expect
      .poll(async () => (await client.day(today)).done)
      .toMatchObject([{ source: "as_needed", amount: 1, takenAt: minuteOf(at(10)) }]);
  });

  test("in Portuguese, a syrup asks how much in mL and says to type a number", async () => {
    const { client } = await show(<TakeAsNeededScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: (client) =>
        dipirona(client, { name: "Dipirona gotas", form: "liquid", unit: "ml", stock: 100 }),
    });
    const amount = page.getByRole("textbox", { name: "Quanto você tomou, em mL?" });
    await expect.element(amount).toHaveValue("");
    await page.getByRole("button", { name: "Tomar" }).click();
    await expect.element(page.getByText("Digite quanto você tomou em números.")).toBeVisible();
    await amount.fill("2,5");
    await page.getByRole("button", { name: "Tomar" }).click();
    await expect.poll(async () => stock(client)).toBe(97.5);
  });

  test("a cream asks how much was used, in g, and the button says Use", async () => {
    const { client } = await show(<TakeAsNeededScreen medicineId={medicineId} />, {
      timeZone: () => timeZone,
      before: (client) =>
        dipirona(client, { name: "Hidratante", form: "cream", unit: "g", stock: 50 }),
    });
    const amount = page.getByRole("textbox", { name: "How much did you use, in g?" });
    await page.getByRole("button", { name: "Use" }).click();
    await expect.element(page.getByText("Enter how much you used as a number.")).toBeVisible();
    await amount.fill("2");
    await page.getByRole("button", { name: "Use" }).click();
    await expect.poll(async () => stock(client)).toBe(48);
    expect(page.getByText(/\btak(e|en)\b/i).elements()).toHaveLength(0);
  });
});
