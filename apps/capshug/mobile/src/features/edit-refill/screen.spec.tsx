import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { CapshugApiError } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { EditRefillScreen } from "./screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const day = "2026-12-04";
const refillId = "00000000-0000-4000-8000-0000000000bb";

function at(date: number, hours: number, minutes = 0) {
  return new Date(2026, 11, date, hours, minutes);
}

async function refilled(client: LocalCapshugClient) {
  const medicine = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 5,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: day }],
  });
  await client.recordStock(medicine.id, {
    id: refillId,
    kind: "refill",
    quantity: 30,
    priceCents: 2490,
    currency: "BRL",
  });
  vi.setSystemTime(at(5, 10));
}

async function stock(client: LocalCapshugClient) {
  return (await client.listMedicines())[0]?.stock;
}

const button = (name: string) => page.getByRole("button", { name, exact: true });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(4, 9));
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Edit refill screen", () => {
  const { show } = useTestScreen();

  test("a conflicting quantity reloads the saved refill before a retry", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: refilled,
    });
    const quantity = page.getByRole("textbox", { name: "How many did you buy?" });
    await expect.element(quantity).toHaveValue("30");
    await quantity.fill("25");
    await client.editRefill(refillId, { quantity: 20 });
    await button("Save").click();
    await expect.element(quantity).toHaveValue("20");
    expect(await stock(client)).toBe(25);
    await quantity.fill("22");
    await button("Save").click();
    await expect.poll(() => stock(client)).toBe(27);
  });

  test("HIS-4: a refill of 30 changed to 20 takes 10 off the stock", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: refilled,
    });
    expect(await stock(client)).toBe(35);
    const quantity = page.getByRole("textbox", { name: "How many did you buy?" });
    await expect.element(quantity).toHaveValue("30");
    await expect.element(pickerField("Bought on")).toHaveValue(day);
    await quantity.fill("20");
    await button("Save").click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    expect(await stock(client)).toBe(25);
    expect((await client.history(day)).refills).toMatchObject([
      { id: refillId, quantity: 20, priceCents: 2490, currency: "BRL" },
    ]);
  });

  test("HIS-4: Delete asks first, then takes its 30 off the stock", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: refilled,
    });
    await button("Delete").click();
    const asked = page.getByRole("alertdialog", { name: "Delete this refill of Losartana?" });
    await expect
      .element(asked.getByText("Stock goes down by 30. This can't be undone."))
      .toBeVisible();
    await asked.getByRole("button", { name: "Delete" }).click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    expect(await stock(client)).toBe(5);
    expect((await client.history(day)).refills).toEqual([]);
  });

  test("HIS-4: a refill already deleted on another device says so and stays open", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await refilled(client);
        client.failNext("deleteRefill", new CapshugApiError(404, { error: "refill_not_found" }));
      },
    });
    await button("Delete").click();
    await page
      .getByRole("alertdialog", { name: "Delete this refill of Losartana?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect
      .element(page.getByText("This refill was deleted on another device."))
      .toBeVisible();
    expect(routerNavigations()).not.toContain("back");
    expect(await stock(client)).toBe(35);
  });

  test("HIS-4: in Portuguese, a refill already deleted elsewhere says so", async () => {
    await show(<EditRefillScreen date={day} refillId={refillId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await refilled(client);
        client.failNext("editRefill", new CapshugApiError(404, { error: "refill_not_found" }));
      },
    });
    await page.getByRole("textbox", { name: "Quantos você comprou?" }).fill("20");
    await button("Salvar").click();
    await expect
      .element(page.getByText("Esta reposição foi apagada em outro aparelho."))
      .toBeVisible();
    expect(routerNavigations()).not.toContain("back");
  });

  test("HIS-4: in Portuguese, the price is cleared and the purchase moves to an earlier day", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: refilled,
    });
    const edited = vi.spyOn(client, "editRefill");
    const price = page.getByRole("textbox", { name: "Preço em R$ (opcional)" });
    await expect.element(price).toHaveValue("24,90");
    await price.fill("");
    await pick(pickerField("Comprado em"), "2026-12-02");
    await button("Salvar").click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    expect(edited).toHaveBeenCalledWith(refillId, {
      occurredAt: at(2, 12).toISOString(),
      priceCents: null,
      currency: null,
    });
    expect((await client.history("2026-12-02")).refills).toMatchObject([
      { id: refillId, quantity: 30, priceCents: null, currency: null },
    ]);
    expect(await stock(client)).toBe(35);
  });

  test("HIS-4: correcting a price clears only its warning and keeps the draft", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: refilled,
    });
    const edited = vi.spyOn(client, "editRefill");
    const price = page.getByRole("textbox", { name: "Preço em R$ (opcional)" });
    const quantity = page.getByRole("textbox", { name: "Quantos você comprou?" });
    const priceError = page.getByText("Digite o preço em números, como 24,90.");
    const quantityError = page.getByText("Digite quanto você comprou em números.");
    await expect.element(price).toHaveValue("24,90");
    await quantity.fill("");
    await price.fill("24,");
    await button("Salvar").click();
    await expect.element(priceError).toBeVisible();
    await price.fill("15,50");
    await expect.element(priceError).not.toBeInTheDocument();
    await expect.element(quantityError).toBeVisible();
    await quantity.fill("20");
    await expect.element(quantityError).not.toBeInTheDocument();
    await expect.element(price).toHaveValue("15,50");
    expect(edited).not.toHaveBeenCalled();
    await button("Salvar").click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    expect(edited).toHaveBeenCalledTimes(1);
    expect((await client.history(day)).refills).toMatchObject([
      { id: refillId, quantity: 20, priceCents: 1550, currency: "BRL" },
    ]);
    expect(await stock(client)).toBe(25);
  });

  test("in Portuguese, a day still to come and a word for the amount are refused", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: refilled,
    });
    const edited = vi.spyOn(client, "editRefill");
    await page.getByRole("textbox", { name: "Quantos você comprou?" }).fill("trinta");
    await pick(pickerField("Comprado em"), "2026-12-09");
    await button("Salvar").click();
    await expect.element(page.getByText("Digite quanto você comprou em números.")).toBeVisible();
    await expect.element(page.getByText("Escolha hoje ou uma data passada.")).toBeVisible();
    expect(edited).not.toHaveBeenCalled();
  });

  test("offline, says the change needs a connection and keeps what was typed", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: refilled,
    });
    const quantity = page.getByRole("textbox", { name: "How many did you buy?" });
    await quantity.fill("20");
    onlineManager.setOnline(false);
    await expect
      .element(page.getByText("You're offline. Changes to your history need a connection."))
      .toBeVisible();
    await button("Save").click();
    await expect
      .element(page.getByText("This change needs a connection. Try again when you're back online."))
      .toBeVisible();
    await expect.element(quantity).toHaveValue("20");
    expect(await stock(client)).toBe(35);
  });

  test("a refill no longer on its day says so and closes", async () => {
    await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await refilled(client);
        await client.deleteRefill(refillId);
      },
    });
    await expect
      .element(page.getByText("This refill was deleted on another device."))
      .toBeVisible();
    await button("Close").click();
    expect(routerNavigations().at(-1)).toBe("back");
  });
});
