import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { RefillScreen } from "./screen.tsx";

function addMetformina(client: LocalCapshugClient, id: string) {
  return client.createMedicine({
    id,
    name: "Metformina",
    form: "pill",
    stock: 5,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
}

const medicineId = "00000000-0000-4000-8000-0000000000aa";

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Refill screen", () => {
  const { show } = useTestScreen();

  test("STK-4 and STK-5: adds the quantity and keeps the price in the phone's currency", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("30");
    await page.getByRole("textbox", { name: "Price in USD (optional)" }).fill("12.5");
    const answer = client.holdNext("recordStock");
    await page.getByRole("button", { name: "Add to stock" }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 35, lastPrice: { priceCents: 1250, currency: "USD" } });
  });

  test("STK-4: offers one box, so a box of 30 adds 30 with one tap", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Losartana",
          form: "pill",
          stock: 14,
          boxSize: 30,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await expect
      .element(page.getByRole("textbox", { name: "How many did you buy?" }))
      .toHaveValue("30");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 44, boxSize: 30 });
  });

  test("clears only corrected refill errors when reusing the last price in Portuguese", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: async (client) => {
        await addMetformina(client, medicineId);
        await client.recordStock(medicineId, {
          id: client.newId(),
          kind: "refill",
          quantity: 30,
          priceCents: 2490,
          currency: "BRL",
        });
        const [medicine] = await client.listMedicines();
        await client.updateMedicine(medicineId, { version: medicine!.version, boxSize: null });
      },
    });
    const record = vi.spyOn(client, "recordStock");
    const save = page.getByRole("button", { name: "Adicionar ao estoque" });
    const price = page.getByRole("textbox", { name: "Preço em R$ (opcional)" });
    const invalidQuantity = page.getByText("Digite quanto você comprou em números.");
    const invalidPrice = page.getByText("Digite o preço em números, como 24,90.");
    await expect
      .element(page.getByRole("textbox", { name: "Quantos você comprou?" }))
      .toHaveValue("");
    await price.fill("24,");
    await save.click();
    await expect.element(invalidQuantity).toBeVisible();
    await expect.element(invalidPrice).toBeVisible();
    await page.getByRole("textbox", { name: "Quantos você comprou?" }).fill("20");
    await expect.element(invalidQuantity).not.toBeInTheDocument();
    await expect.element(invalidPrice).toBeVisible();
    await page.getByRole("button", { name: "O mesmo da última vez, R$ 24,90" }).click();
    await expect.element(price).toHaveValue("24,90");
    await expect.element(invalidPrice).not.toBeInTheDocument();
    expect(record).not.toHaveBeenCalled();
    await save.click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 55, lastPrice: { priceCents: 2490, currency: "BRL" } });
    expect(record).toHaveBeenCalledExactlyOnceWith(
      medicineId,
      expect.objectContaining({ quantity: 20, priceCents: 2490, currency: "BRL" }),
    );
  });

  test("asks for a number, and the price stays optional", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("");
    await page.getByRole("textbox", { name: "Price in USD (optional)" }).fill("cheap");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect.element(page.getByText("Enter how much you bought as a number.")).toBeVisible();
    await expect
      .element(page.getByText("Enter the price as a number, such as 24.90."))
      .toBeVisible();
    await page.getByRole("textbox", { name: "Price in USD (optional)" }).fill("");
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("10");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 15, lastPrice: null });
  });

  test("a liquid asks in mL", async () => {
    await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Xarope",
          form: "liquid",
          stock: 40,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await expect
      .element(page.getByRole("textbox", { name: "How much did you buy, in mL?" }))
      .toBeVisible();
  });

  test("ADD-8: insulin asks in units", async () => {
    const insulin = (client: LocalCapshugClient) =>
      client.createMedicine({
        id: medicineId,
        name: "Lantus",
        form: "injection",
        unit: "iu",
        stock: 100,
        schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
      });
    const { client } = await show(<RefillScreen medicineId={medicineId} />, { before: insulin });
    await page.getByRole("textbox", { name: "How much did you buy, in units?" }).fill("300");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ unit: "iu", stock: 400 });
  });

  test("ADD-8: in Portuguese, insulin asks in UI", async () => {
    await show(<RefillScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Lantus",
          form: "injection",
          unit: "iu",
          stock: 100,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await expect
      .element(page.getByRole("textbox", { name: "Quanto você comprou, em UI?" }))
      .toBeVisible();
  });

  test("offline, closes and alerts that the refill needs a connection", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("30");
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Add to stock" }).click();
    expect(routerNavigations()).toContain("back");
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This change needs a connection. Try again when you're back online.");
    expect((await client.listMedicines())[0]).toMatchObject({ stock: 5 });
  });

  test("STK-4: the purchase date starts on today and takes an earlier day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    const recorded = vi.spyOn(client, "recordStock");
    const date = pickerField("Bought on");
    await expect.element(date).toHaveValue("2026-12-04");
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("30");
    await pick(date, "2026-12-05");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect.element(page.getByText("Choose today or an earlier day.")).toBeVisible();
    await pick(date, "2026-12-01");
    await expect.element(date).toHaveValue("2026-12-01");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect.poll(() => recorded.mock.calls.length).toBe(1);
    const movement = recorded.mock.calls[0]?.[1];
    expect(movement).toMatchObject({ kind: "refill", quantity: 30 });
    expect(new Date(String(movement?.occurredAt)).toLocaleDateString("en-CA")).toBe("2026-12-01");
  });

  test("on Android in Portuguese, refuses a day still to come", async () => {
    setPlatform("android");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (client) => addMetformina(client, medicineId),
    });
    const recorded = vi.spyOn(client, "recordStock");
    const date = pickerField("Comprado em");
    await expect.element(date).toHaveAttribute("aria-valuetext", "4 de dez. de 2026");
    await page.getByRole("textbox", { name: "Quantos você comprou?" }).fill("30");
    await pick(date, "2026-12-06");
    await page.getByRole("button", { name: "Adicionar ao estoque" }).click();
    await expect.element(page.getByText("Escolha hoje ou uma data passada.")).toBeVisible();
    expect(recorded).not.toHaveBeenCalled();
  });
});
