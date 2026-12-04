import type { LocalCapshugClient } from "@capshug/client/local";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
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

afterEach(() => onlineManager.setOnline(true));

describe("Capshug's Refill screen", () => {
  const { show } = useTestScreen();

  test("STK-4 and STK-5: adds the quantity and keeps the price in the phone's currency", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("30");
    await page.getByRole("textbox", { name: "Price in USD, if you want to keep it" }).fill("12.5");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 35, packSize: 35, lastPrice: { priceCents: 1250, currency: "USD" } });
  });

  test("offers the last price paid, in its currency, in Portuguese", async () => {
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
      },
    });
    await page.getByRole("button", { name: "O mesmo da última vez, R$ 24,90" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Preço em BRL, se quiser guardar" }))
      .toHaveValue("24,90");
    await page.getByRole("textbox", { name: "Quantos você comprou?" }).fill("30");
    await page.getByRole("button", { name: "Adicionar ao estoque" }).click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 65, lastPrice: { priceCents: 2490, currency: "BRL" } });
  });

  test("asks for a number, and the price stays optional", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    await page.getByRole("textbox", { name: "Price in USD, if you want to keep it" }).fill("cheap");
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect.element(page.getByText("Enter how much you bought as a number.")).toBeVisible();
    await expect
      .element(page.getByText("Enter the price as a number, such as 24.90."))
      .toBeVisible();
    await page.getByRole("textbox", { name: "Price in USD, if you want to keep it" }).fill("");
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

  test("offline, says the refill needs a connection and keeps what was typed", async () => {
    const { client } = await show(<RefillScreen medicineId={medicineId} />, {
      before: (client) => addMetformina(client, medicineId),
    });
    await page.getByRole("textbox", { name: "How many did you buy?" }).fill("30");
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Add to stock" }).click();
    await expect
      .element(page.getByText("This change needs a connection. Try again when you're back online."))
      .toBeVisible();
    await expect
      .element(page.getByRole("textbox", { name: "How many did you buy?" }))
      .toHaveValue("30");
    expect((await client.listMedicines())[0]).toMatchObject({ stock: 5 });
  });
});
