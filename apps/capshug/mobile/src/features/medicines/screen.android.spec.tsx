import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's Medicines screen on Android", () => {
  const { show } = useTestScreen();

  test.each([
    { opened: "its button", button: "left" },
    { opened: "holding the pack", button: "right" },
  ] as const)("MED-6: pauses from the menu opened by $opened", async ({ button }) => {
    await show(<MedicinesRoute />, {
      before: (client) =>
        client.createMedicine({
          id: client.newId(),
          name: "Clonazepam",
          form: "pill",
          stock: 20,
          schedules: [
            {
              id: client.newId(),
              kind: "times",
              startsOn: "2026-12-04",
              times: [{ time: "08:00", amount: 1 }],
              every: 1,
              unit: "day",
            },
          ],
        }),
    });
    const name = button === "left" ? "Options for Clonazepam" : /^Clonazepam, 20 of 20 pills left/;
    await page.getByRole("button", { name }).click({ button });
    await page.getByRole("dialog").getByRole("button", { name: "Pause" }).click();
    await page
      .getByRole("alertdialog", { name: "Pause Clonazepam?" })
      .getByRole("button", { name: "Until I resume" })
      .click();
    await expect.element(page.getByText("Paused", { exact: true })).toBeVisible();
  });
});
