import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { CapshugApiError } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { TookItScreen } from "./screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = "2026-12-04";
const missedId = "00000000-0000-4000-8000-000000000006";

function at(hours: number, minutes = 0) {
  return new Date(2026, 11, 4, hours, minutes);
}

function clock(locale: string, hours: number, minutes = 0) {
  return new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(at(hours, minutes));
}

async function missLosartana(client: LocalCapshugClient) {
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    strength: "50 mg",
    stock: 10,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: today,
        times: [
          { time: "08:00", amount: 1 },
          { time: "09:00", amount: 1 },
        ],
        every: 1,
        unit: "day",
      },
    ],
  });
  vi.setSystemTime(at(9, 15));
}

async function missedDose(client: LocalCapshugClient) {
  const day = await client.day(today);
  return [...day.missed, ...day.done].find(({ localDue }) => localDue.endsWith("08:00"));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(0, 30));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Capshug's Took it screen", () => {
  const { show } = useTestScreen();

  test("TOD-3: a missed dose is taken at the time typed, and the screen closes", async () => {
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      timeZone: () => timeZone,
      before: missLosartana,
    });
    expect((await missedDose(client))?.id).toBe(missedId);
    const field = page.getByRole("textbox", { name: "What time did you take it?" });
    await expect.element(field).toHaveValue(clock("en", 9, 15));
    await expect.element(page.getByText(`Was due at ${clock("en", 8)} · 50 mg`)).toBeVisible();
    await field.fill("8:40");
    await page.getByRole("button", { name: `Took it at ${clock("en", 8, 40)}` }).click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    await expect
      .poll(() => missedDose(client))
      .toMatchObject({
        status: "taken",
        takenAt: at(8, 40).toISOString(),
        timing: "late",
      });
  });

  test("a time it can't read says how to write one, in Portuguese", async () => {
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: missLosartana,
    });
    const field = page.getByRole("textbox", { name: "Que horas você tomou?" });
    await expect.element(field).toHaveValue("09:15");
    await field.fill("oito");
    await page.getByRole("button", { name: "Tomei" }).click();
    await expect.element(page.getByText("Digite um horário como 08:40, até agora.")).toBeVisible();
    await field.fill("20h15");
    await page.getByRole("button", { name: "Tomei" }).click();
    await expect.element(page.getByText("Digite um horário como 08:40, até agora.")).toBeVisible();
    expect((await missedDose(client))?.status).toBe("missed");
    await field.fill("8h40");
    await expect.element(page.getByRole("button", { name: "Tomei às 08:40" })).toBeVisible();
  });

  test("a refused save stays open and says why, with the time kept", async () => {
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await missLosartana(client);
        client.failNext("takeDoses", new CapshugApiError(409, { error: "dose_changed" }));
      },
    });
    const field = page.getByRole("textbox", { name: "What time did you take it?" });
    await field.fill("8:40");
    await page.getByRole("button", { name: `Took it at ${clock("en", 8, 40)}` }).click();
    await expect
      .element(page.getByText("This dose changed on another device. Check it and try again."))
      .toBeVisible();
    await expect.element(field).toHaveValue("8:40");
    expect(routerNavigations()).not.toContain("back");
    expect((await missedDose(client))?.status).toBe("missed");
  });

  test("a dose already recorded elsewhere says it's no longer on the list", async () => {
    await show(<TookItScreen doseId="00000000-0000-4000-8000-0000000000ff" />, {
      timeZone: () => timeZone,
      before: missLosartana,
    });
    await expect.element(page.getByText("This dose is no longer on today's list.")).toBeVisible();
  });
});
