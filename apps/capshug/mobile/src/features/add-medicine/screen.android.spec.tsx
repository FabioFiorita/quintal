import { setRegionCode } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import ManualRoute from "../../app/medicines/add/manual.tsx";
import { pick, pickerField, systemDialog } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";

const addByHand = (
  <AddMedicineFlow>
    <ManualRoute />
  </AddMedicineFlow>
);

const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const button = (name: string) => page.getByRole("button", { name, exact: true });

const closesToMedicines = ["navigation.goBack", "/(tabs)/(medicines)/medicines"];

beforeEach(() => {
  setRegionCode("BR");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
});

afterEach(() => {
  setRegionCode("US");
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("adding a medicine by hand on the phone", () => {
  const { show } = useTestScreen();

  test("on Android, times show as the phone is set and the last day stays empty after Cancel", async () => {
    const { client } = await show(addByHand);
    await textbox("Name").fill("Amoxicilina");
    await expect.element(pickerField("Time 1")).toHaveAttribute("aria-valuetext", "8:00 AM");
    await button("Add a time").click();
    await expect.element(pickerField("Time 2")).toHaveAttribute("aria-valuetext", "9:00 AM");
    await pick(pickerField("Time 2"), "14:00");
    await expect.element(pickerField("Time 2")).toHaveAttribute("aria-valuetext", "2:00 PM");
    const lastDay = pickerField("Last day of treatment (optional)");
    await lastDay.click();
    await systemDialog().getByRole("button", { name: "Cancel" }).click();
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Choose a date");
    await pick(lastDay, "2026-12-10");
    await expect.element(lastDay).toHaveAttribute("aria-valuetext", "Dec 10, 2026");
    await button("Add").click();
    await expect.poll(routerNavigations).toEqual(closesToMedicines);
    const [made] = await client.listMedicines();
    expect(made?.schedules[0]).toMatchObject({ times: [{ time: "08:00" }, { time: "14:00" }] });
    expect(new Date(made?.courseEndsAt ?? "").toLocaleDateString("en-CA")).toBe("2026-12-11");
  });
});
