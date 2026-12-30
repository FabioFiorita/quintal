import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { CapshugApiError } from "@capshug/client";
import type { CapshugSandbox } from "@capshug/client/sandbox";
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

async function refilled(client: CapshugSandbox) {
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

async function stock(client: CapshugSandbox) {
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

  test("a refill deleted here closes the screen, even when its day reloads before the medicines", async () => {
    const { client } = await show(<EditRefillScreen date={day} refillId={refillId} />, {
      timeZone: () => timeZone,
      before: refilled,
    });
    await expect.element(button("Delete")).toBeVisible();
    const medicinesArrive = client.holdNext("listMedicines");
    const history = vi.spyOn(client, "history");
    await button("Delete").click();
    await page
      .getByRole("alertdialog", { name: "Delete this refill of Losartana?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect.poll(async () => (await history.mock.results.at(-1)?.value)?.refills).toEqual([]);
    await expect.element(page.getByText("Losartana")).toBeVisible();
    medicinesArrive();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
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
});
