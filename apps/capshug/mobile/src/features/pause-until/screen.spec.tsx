import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { PauseUntilScreen } from "./screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";
const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("pausing a medicine until a date", () => {
  const { show } = useTestScreen();

  test("LIF-1: pauses until tomorrow at 08:00 to begin with, then closes", async () => {
    const { client } = await show(<PauseUntilScreen medicineId={medicineId} />, {
      now: () => "2026-12-04T15:00:00.000Z",
      before: (local) =>
        local.createMedicine({
          id: medicineId,
          name: "Clonazepam",
          form: "pill",
          schedules: [{ id: local.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await expect.element(textbox("Resume on")).toHaveValue("12/05/2026");
    await expect.element(textbox("At")).toHaveValue("8:00 AM");
    await textbox("At").fill("9:30 PM");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    const [paused] = await client.listMedicines();
    expect(paused?.status).toBe("paused");
    expect(paused?.pause?.endsAt).toBe(new Date(2026, 11, 5, 21, 30).toISOString());
  });

  test("refuses a day already gone, in Portuguese", async () => {
    await show(<PauseUntilScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: (local) =>
        local.createMedicine({
          id: medicineId,
          name: "Clonazepam",
          form: "pill",
          schedules: [{ id: local.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await textbox("Retomar em").fill("01/12/2026");
    await page.getByRole("button", { name: "Pausar", exact: true }).click();
    await expect
      .element(page.getByText("Digite uma data como 05/12/2026, hoje ou depois."))
      .toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });
});
