import { setPlatform } from "@quintal/mobile-testing/react-native";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { ReactElement } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { useSheets } from "../../ui/index.ts";
import { CorrectStockScreen } from "./screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";

function add(client: LocalCapshugClient, stock: number | null) {
  return client.createMedicine({
    id: medicineId,
    name: "Losartana",
    form: "pill",
    stock,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
}

function ShortSheet({ children }: { children: ReactElement }) {
  const { screenLayout, sheet } = useSheets({ closeLabel: "Close" });
  return screenLayout({ options: sheet("Correct stock", { height: "content" }), children });
}

describe("Capshug's Correct stock screen", () => {
  const { show } = useTestScreen();

  test("Android shows the full recovery message in the dialog body when the count changed", async () => {
    setPlatform("android");
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      before: (local) => add(local, 15),
    });
    const field = page.getByRole("textbox", { name: "How many do you have now?" });
    await expect.element(field).toHaveValue("15");
    await client.recordStock(medicineId, { id: client.newId(), kind: "adjust", count: 14 });
    await page.getByRole("button", { name: "Save" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog).toBeVisible();
    expect(dialog.element().textContent).toContain(
      "This medicine changed on another device. Review it and save again.",
    );
    expect((await client.listMedicines())[0]?.stock).toBe(14);
  });

  test("STK-6: records the count you have now, keeping the box size", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      before: (client) => add(client, 15),
    });
    const count = page.getByRole("textbox", { name: "How many do you have now?" });
    await expect.element(count).toHaveValue("15");
    await count.fill("12");
    const answer = client.holdNext("recordStock");
    await page.getByRole("button", { name: "Save" }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 12, boxSize: 15 });
  });

  test("opens at the height of its content, with Save right below the count", async () => {
    await show(
      <ShortSheet>
        <CorrectStockScreen medicineId={medicineId} />
      </ShortSheet>,
      { before: (client) => add(client, 15) },
    );
    await expect.element(page.getByText("Correct stock", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Close" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
    expect(page.getByTestId("scroll-view").elements()).toHaveLength(0);
    expect(page.getByTestId("keyboard-sticky").elements()).toHaveLength(0);
  });

  test("starts counting a medicine that wasn't, in Portuguese", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (client) => add(client, null),
    });
    const count = page.getByRole("textbox", { name: "Quantos você tem agora?" });
    await expect.element(count).toHaveValue("");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect.element(page.getByText("Digite quanto você tem agora em números.")).toBeVisible();
    await count.fill("8");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect.poll(async () => (await client.listMedicines())[0]).toMatchObject({ stock: 8 });
  });

  test("ADD-8: in Portuguese, an insulin is counted in UI", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Lantus",
          form: "injection",
          unit: "iu",
          stock: 300,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    const count = page.getByRole("textbox", { name: "Quanto você tem agora, em UI?" });
    await expect.element(count).toHaveValue("300");
    await count.fill("240");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect.poll(async () => (await client.listMedicines())[0]).toMatchObject({ stock: 240 });
  });

  test("ADD-8: in English, an insulin asks how much in units", async () => {
    await show(<CorrectStockScreen medicineId={medicineId} />, {
      before: (client) =>
        client.createMedicine({
          id: medicineId,
          name: "Lantus",
          form: "injection",
          unit: "iu",
          stock: 300,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await expect
      .element(page.getByRole("textbox", { name: "How much do you have now, in units?" }))
      .toBeVisible();
  });
});
