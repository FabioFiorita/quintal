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

  test("STK-6: records the count you have now, keeping the pack it came from", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      before: (client) => add(client, 15),
    });
    const count = page.getByRole("textbox", { name: "How many do you have now?" });
    await expect.element(count).toHaveValue("15");
    await count.fill("12");
    await page.getByRole("button", { name: "Save count" }).click();
    await expect
      .poll(async () => (await client.listMedicines())[0])
      .toMatchObject({ stock: 12, packSize: 15 });
  });

  test("starts counting a medicine that wasn't, in Portuguese", async () => {
    const { client } = await show(<CorrectStockScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (client) => add(client, null),
    });
    const count = page.getByRole("textbox", { name: "Quantos você tem agora?" });
    await expect.element(count).toHaveValue("");
    await page.getByRole("button", { name: "Salvar contagem" }).click();
    await expect.element(page.getByText("Digite quanto você tem agora em números.")).toBeVisible();
    await count.fill("8");
    await page.getByRole("button", { name: "Salvar contagem" }).click();
    await expect.poll(async () => (await client.listMedicines())[0]).toMatchObject({ stock: 8 });
  });
});
