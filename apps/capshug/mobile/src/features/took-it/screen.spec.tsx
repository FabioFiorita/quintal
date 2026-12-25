import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { CapshugApiError } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField } from "../../testing/pickers.ts";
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

async function missLosartana(
  client: LocalCapshugClient,
  medicine: Partial<CreateMedicine> = {},
  times = ["08:00", "09:00"],
) {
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
        times: times.map((time) => ({ time, amount: 1 })),
        every: 1,
        unit: "day",
      },
    ],
    ...medicine,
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
  const { show, leave } = useTestScreen();

  test("the default after midnight saves the current minute for yesterday's dose", async () => {
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await missLosartana(client, {}, ["23:45"]);
        vi.setSystemTime(at(24, 10));
      },
    });
    await page.getByRole("button", { name: `Took it at ${clock("en", 0, 10)}` }).click();
    await expect
      .poll(async () => (await client.day(today)).done)
      .toMatchObject([{ takenAt: at(24, 10).toISOString() }]);
  });

  test("TOD-3: a missed dose is taken at the time picked, and the screen closes", async () => {
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      timeZone: () => timeZone,
      before: missLosartana,
    });
    expect((await missedDose(client))?.id).toBe(missedId);
    const field = pickerField("What time did you take it?");
    await expect.element(field).toHaveValue("09:15");
    await expect
      .element(page.getByText(`Was due at ${clock("en", 8)}`, { exact: true }))
      .toBeVisible();
    await expect.element(page.getByText("50 mg", { exact: true })).toBeVisible();
    await pick(field, "08:40");
    const answer = client.holdNext("takeDoses");
    await page.getByRole("button", { name: `Took it at ${clock("en", 8, 40)}` }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect
      .poll(() => missedDose(client))
      .toMatchObject({
        status: "taken",
        takenAt: at(8, 40).toISOString(),
        timing: "late",
      });
  });

  test("another person's dose is taken at the time on their own clock", async () => {
    vi.setSystemTime(new Date("2026-12-04T10:00:00.000Z"));
    let doseId = "";
    const TookIt = () => <TookItScreen doseId={doseId} />;
    const { client } = await show(<TookIt />, {
      timeZone: () => "America/Sao_Paulo",
      before: async (local) => {
        const mother = await local.createPerson({
          id: local.newId(),
          name: "Mãe",
          timeZone: "America/New_York",
        });
        await missLosartana(local, { personId: mother.id }, ["09:00"]);
        vi.setSystemTime(new Date("2026-12-04T15:00:00.000Z"));
        const { missed, groups } = await local.day(today);
        doseId = [...missed, ...groups.flatMap(({ doses }) => doses)][0]!.id;
      },
    });
    await pick(pickerField("What time did Mãe take it?"), "09:30");
    await page.getByRole("button", { name: /Took it at/ }).click();
    await expect
      .poll(async () => (await client.day(today)).done)
      .toMatchObject([{ id: doseId, takenAt: "2026-12-04T14:30:00.000Z" }]);
  });

  test("a time later than now says to choose an earlier one, in Portuguese on a 24-hour phone", async () => {
    setUses24hourClock(true);
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: missLosartana,
    });
    const field = pickerField("Que horas você tomou?");
    await expect.element(field).toHaveValue("09:15");
    await pick(field, "20:15");
    await page.getByRole("button", { name: "Tomei", exact: true }).click();
    await expect.element(page.getByText("Escolha o horário atual ou um anterior.")).toBeVisible();
    expect((await missedDose(client))?.status).toBe("missed");
    await pick(field, "08:40");
    await expect
      .element(page.getByText("Escolha o horário atual ou um anterior."))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Tomei às 08:40" })).toBeVisible();
  });

  test("in Portuguese, a cream asks when it was used and saves as Usei", async () => {
    setUses24hourClock(true);
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: (client) =>
        missLosartana(client, { name: "Hidratante", form: "cream", unit: "g", strength: null }),
    });
    const field = pickerField("Que horas você usou?");
    await pick(field, "08:40");
    await page.getByRole("button", { name: "Usei às 08:40" }).click();
    await expect.poll(() => missedDose(client)).toMatchObject({ status: "taken" });
    expect(page.getByText(/tom(ar|ei|ou)/i).elements()).toHaveLength(0);
  });

  test("a refused save alerts after the screen closes", async () => {
    const { client } = await show(<TookItScreen doseId={missedId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await missLosartana(client);
        client.failNext("takeDoses", new CapshugApiError(409, { error: "dose_changed" }));
      },
    });
    const field = pickerField("What time did you take it?");
    await pick(field, "08:40");
    await page.getByRole("button", { name: `Took it at ${clock("en", 8, 40)}` }).click();
    expect(routerNavigations()).toContain("back");
    leave();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This dose changed on another device. Check it and try again.");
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
