import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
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

describe("Capshug's Correct stock screen", () => {
  const { show } = useTestScreen();

  test("STK-6: records the count you have now, keeping the box size", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      before: (client) => add(client, 15),
    });
    const count = page.getByRole("textbox", { name: "How many are left?" });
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

  test("starts counting a medicine that wasn't, in Portuguese", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (client) => add(client, null),
    });
    const count = page.getByRole("textbox", { name: "Quantos ainda restam?" });
    await expect.element(count).toHaveValue("");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect.element(page.getByText("Digite quanto ainda resta em números.")).toBeVisible();
    await count.fill("8");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect.poll(async () => (await client.listMedicines())[0]).toMatchObject({ stock: 8 });
  });
});
