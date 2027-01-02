import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { CapshugSandbox } from "@capshug/client/sandbox";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { RefillScreen } from "./screen.tsx";

function addMetformina(client: CapshugSandbox, id: string) {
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
    expect(routerNavigations()).toEqual([]);
    answer();
    await expect.poll(routerNavigations).toEqual(["back"]);
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 35, lastPrice: { priceCents: 1250, currency: "USD" } });
  });

  test("a refill that fails stays open with what was typed, and trying again saves it once", async () => {
    const { client, haptics } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    const quantity = page.getByRole("textbox", { name: "How many did you buy?" });
    const save = page.getByRole("button", { name: "Add to stock" });
    await quantity.fill("30");
    client.failNext("recordStock", new Error("connection reset"));
    await save.click();
    await expect.element(page.getByText("Something went wrong.")).toBeVisible();
    await expect.element(quantity).toHaveValue("30");
    expect(routerNavigations()).toEqual([]);
    expect(haptics()).toEqual([]);
    await save.click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(haptics()).toEqual(["success"]);
    expect(await client.listMedicines()).toMatchObject([{ stock: 35 }]);
  });

  test("STK-4: asks which number 1,000 is, and adds a thousand when that is the answer", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    const quantity = page.getByRole("textbox", { name: "How many did you buy?" });
    const save = page.getByRole("button", { name: "Add to stock" });
    await quantity.fill("1,000");
    await save.click();
    await expect.element(page.getByText("Did you mean 1,000 or 1?")).toBeVisible();
    await page.getByRole("button", { name: "1,000" }).click();
    await expect.element(quantity).toHaveValue("1000");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await save.click();
    await expect.poll(async () => (await client.listMedicines())[0]).toMatchObject({ stock: 1005 });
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
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(record).toHaveBeenCalledExactlyOnceWith(
      medicineId,
      expect.objectContaining({ quantity: 20, priceCents: 2490, currency: "BRL" }),
    );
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
});
