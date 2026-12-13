import type { LocalCapshugClient } from "@capshug/client/local";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField, systemDialog } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { PauseUntilScreen } from "./screen.tsx";

const medicineId = "00000000-0000-4000-8000-0000000000aa";

function addClonazepam(local: LocalCapshugClient) {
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
    expect(routerNavigations()).toEqual(["back"]);
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "paused" }]);
  });

  test("the current minute is already too early in Portuguese", async () => {
    vi.setSystemTime(new Date(2026, 11, 4, 8));
    await show(<PauseUntilScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: addClonazepam,
    });
    await pick(pickerField("Retomar em"), "2026-12-04");
    await page.getByRole("button", { name: "Pausar", exact: true }).click();
    await expect
      .element(page.getByText("Esse horário já passou. Escolha um mais tarde."))
      .toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });

  test("LIF-1: pauses until tomorrow at 08:00 to begin with, then closes", async () => {
    const { client } = await show(<PauseUntilScreen medicineId={medicineId} />, {
      now: () => "2026-12-04T15:00:00.000Z",
      before: addClonazepam,
    });
    await expect.element(pickerField("Resume on")).toHaveValue("2026-12-05");
    await expect.element(pickerField("At")).toHaveValue("08:00");
    await pick(pickerField("At"), "21:30");
    const answer = client.holdNext("pauseMedicine");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "paused" }]);
    const [paused] = await client.listMedicines();
    expect(paused?.pause?.endsAt).toBe(new Date(2026, 11, 5, 21, 30).toISOString());
  });

  test("refuses a day already gone, in Portuguese", async () => {
    await show(<PauseUntilScreen medicineId={medicineId} />, {
      locale: "pt-BR",
      before: addClonazepam,
    });
    await expect.element(pickerField("Retomar em")).toHaveValue("2026-12-05");
    await pick(pickerField("Retomar em"), "2026-12-01");
    await page.getByRole("button", { name: "Pausar", exact: true }).click();
    await expect.element(page.getByText("Escolha hoje ou uma data futura.")).toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });

  test.each([
    { locale: "en", uses24hourClock: false, start: "8:00 AM", picked: "9:30 PM" },
    { locale: "en", uses24hourClock: true, start: "08:00", picked: "21:30" },
    { locale: "pt-BR", uses24hourClock: false, start: "08:00 AM", picked: "09:30 PM" },
    { locale: "pt-BR", uses24hourClock: true, start: "08:00", picked: "21:30" },
  ] as const)(
    "on Android in $locale with the phone on 24 hours $uses24hourClock, the time and its dialog follow the phone",
    async ({ locale, uses24hourClock, start, picked }) => {
      setPlatform("android");
      setUses24hourClock(uses24hourClock);
      const { client } = await show(<PauseUntilScreen medicineId={medicineId} />, {
        locale,
        before: addClonazepam,
      });
      const at = pickerField(locale === "en" ? "At" : "Às");
      await expect.element(at).toHaveAttribute("aria-valuetext", start);
      await at.click();
      await expect
        .element(systemDialog())
        .toHaveAttribute("data-clock", uses24hourClock ? "24-hour" : "12-hour");
      await systemDialog().getByLabelText("Time").fill("21:30");
      await systemDialog().getByRole("button", { name: "OK" }).click();
      await expect.element(at).toHaveAttribute("aria-valuetext", picked);
      await page
        .getByRole("button", { name: locale === "en" ? "Pause" : "Pausar", exact: true })
        .click();
      await expect.poll(routerNavigations).toEqual(["back"]);
      expect((await client.listMedicines())[0]?.pause?.endsAt).toBe(
        new Date(2026, 11, 5, 21, 30).toISOString(),
      );
    },
  );
});
