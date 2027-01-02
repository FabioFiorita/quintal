import type { CapshugSandbox } from "@capshug/client/sandbox";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { PauseUntilScreen } from "./screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";

function addClonazepam(local: CapshugSandbox) {
  return local.createMedicine({
    id: medicineId,
    name: "Clonazepam",
    form: "pill",
    schedules: [{ id: local.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("pausing a medicine until a date", () => {
  const { show } = useTestScreen();

  test("a past time today keeps the sheet open until the time is corrected", async () => {
    vi.setSystemTime(new Date(2026, 11, 4, 14));
    const { client } = await show(<PauseUntilScreen medicineId={medicineId} />, {
      before: addClonazepam,
    });
    await pick(pickerField("Resume on"), "2026-12-04");
    const save = page.getByRole("button", { name: "Pause", exact: true });
    await save.click();
    expect(routerNavigations()).toEqual([]);
    await expect
      .element(page.getByText("That moment has already passed. Choose a later one."))
      .toBeVisible();
    await pick(pickerField("At"), "14:30");
    await save.click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "paused" }]);
  });

  test("a pause that fails stays open with the chosen time", async () => {
    const { client } = await show(<PauseUntilScreen medicineId={medicineId} />, {
      before: addClonazepam,
    });
    await pick(pickerField("At"), "21:30");
    client.failNext("pauseMedicine", new Error("connection reset"));
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect.element(page.getByText("Something went wrong.")).toBeVisible();
    await expect.element(pickerField("At")).toHaveValue("21:30");
    expect(routerNavigations()).toEqual([]);
  });

  test("LIF-1: pauses until tomorrow at 08:00 to begin with, then closes", async () => {
    const { client } = await show(<PauseUntilScreen medicineId={medicineId} />, {
      before: addClonazepam,
    });
    await expect.element(pickerField("Resume on")).toHaveValue("2026-12-05");
    await expect.element(pickerField("At")).toHaveValue("08:00");
    await pick(pickerField("At"), "21:30");
    const answer = client.holdNext("pauseMedicine");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    expect(routerNavigations()).toEqual([]);
    answer();
    await expect.poll(routerNavigations).toEqual(["back"]);
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "paused" }]);
    const [paused] = await client.listMedicines();
    expect(paused?.pause?.endsAt).toBe(new Date(2026, 11, 5, 21, 30).toISOString());
  });
});
