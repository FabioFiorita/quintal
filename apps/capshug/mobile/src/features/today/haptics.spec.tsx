import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import ReportsRoute from "../../app/(tabs)/(reports)/reports.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = "2026-12-04";

describe("Capshug haptics", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 4, 7, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("taps success when taking a dose and light on Undo and Skip", async () => {
    const { haptics } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await client.createMedicine({
          id: client.newId(),
          name: "Losartan",
          form: "pill",
          stock: 10,
          schedules: [
            {
              id: client.newId(),
              kind: "times",
              startsOn: today,
              every: 1,
              unit: "day",
              times: [{ time: "08:00", amount: 1 }],
            },
          ],
        });
        vi.setSystemTime(new Date(2026, 11, 4, 8, 5));
      },
    });

    await page.getByRole("button", { name: "Take Losartan" }).click();
    await expect.poll(haptics).toEqual(["success"]);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(haptics).toEqual(["success", "light"]);

    await page.getByRole("button", { name: "Skip Losartan" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Skip" }).click();
    await expect.poll(haptics).toEqual(["success", "light", "light"]);
  });

  test("taps selection when switching Progress views and report periods", async () => {
    const { haptics } = await show(<ReportsRoute />, { timeZone: () => timeZone });

    await page.getByRole("button", { name: "Report", exact: true }).click();
    await expect.poll(haptics).toEqual(["selection"]);

    await page.getByRole("button", { name: "Month", exact: true }).click();
    await expect.poll(haptics).toEqual(["selection", "selection"]);
  });
});
