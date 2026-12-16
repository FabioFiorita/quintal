import { useState } from "react";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { CapshugApiError, historyQueryOptions, useCapshugClient } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine, Dose } from "@capshug/contracts";
import { focusManager, useQueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { pick, pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";
import { EditDoseScreen } from "./screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const day = "2026-12-04";

function at(date: number, hours: number, minutes = 0) {
  return new Date(2026, 11, date, hours, minutes);
}

function clock(hours: number, minutes = 0) {
  return new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(at(4, hours, minutes));
}

async function addLosartana(
  client: LocalCapshugClient,
  schedule: "daily" | "as_needed" = "daily",
  medicine: Partial<CreateMedicine> = {},
) {
  vi.setSystemTime(at(4, 7));
  return client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 10,
    ...medicine,
    schedules: [
      schedule === "daily"
        ? {
            id: client.newId(),
            kind: "times",
            startsOn: day,
            times: [
              { time: "08:00", amount: 1 },
              { time: "20:00", amount: 1 },
            ],
            every: 1,
            unit: "day",
          }
        : { id: client.newId(), kind: "as_needed", startsOn: day },
    ],
  });
}

async function morningOf(client: LocalCapshugClient) {
  return (await client.history(day)).doses.find(({ localDue }) => localDue.endsWith("08:00"));
}

async function stock(client: LocalCapshugClient) {
  return (await client.listMedicines())[0]?.stock;
}

async function takenAtEight(client: LocalCapshugClient) {
  await addLosartana(client);
  vi.setSystemTime(at(4, 8));
  const morning = await morningOf(client);
  await client.takeDoses({
    doses: [{ id: morning!.id, version: morning!.version }],
    takenAt: at(4, 8).toISOString(),
  });
  vi.setSystemTime(at(5, 10));
  return morning!;
}

async function skippedAfterMovingEveningToNoon(client: LocalCapshugClient) {
  const made = await addLosartana(client);
  vi.setSystemTime(at(4, 21));
  await client.updateMedicine(made.id, {
    version: made.version,
    schedules: [
      {
        id: made.schedules[0]!.id,
        kind: "times",
        startsOn: day,
        times: [
          { time: "08:00", amount: 1 },
          { time: "12:30", amount: 1 },
        ],
        every: 1,
        unit: "day",
      },
    ],
  });
  const moved = (await client.history(day)).doses.find(({ localDue }) =>
    localDue.endsWith("12:30"),
  );
  const skipped = await client.skipDoses({
    doses: [{ id: moved!.id, version: moved!.version }],
  });
  return skipped.doses[0]!;
}

async function missedYesterday(client: LocalCapshugClient) {
  await addLosartana(client);
  vi.setSystemTime(at(5, 10));
  return (await morningOf(client))!;
}

async function creamMissedYesterday(client: LocalCapshugClient) {
  await addLosartana(client, "daily", { name: "Hidratante", form: "cream", unit: "g", stock: 50 });
  vi.setSystemTime(at(5, 10));
  return (await morningOf(client))!;
}

const button = (name: string) => page.getByRole("button", { name, exact: true });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(4, 7));
});

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

function appReturns() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

describe("Capshug's Edit dose screen", () => {
  const { show } = useTestScreen();

  test.each([
    { warm: true, held: true },
    { warm: false, held: true },
    { warm: true, held: false },
    { warm: false, held: false },
    { warm: true, held: false, readFails: true },
  ])(
    "correct Take from Done with cached History $warm and Take in flight $held, retry $readFails",
    async ({ warm, held, readFails }) => {
      const { client } = await show(<Correction warm={warm} />, {
        timeZone: () => timeZone,
        before: async (client) => {
          await addLosartana(client);
          await addLosartana(client, "daily", { name: "Metformina" });
          vi.setSystemTime(at(4, 8));
        },
      });
      const losartana = (await client.listMedicines()).find((m) => m.name === "Losartana")!;
      const original = await client.history(day);
      const target = original.doses.find(
        (d) => d.localDue.endsWith("08:00") && d.medicineId === losartana.id,
      )!;
      const reads = vi.spyOn(client, "history");
      const take = vi.spyOn(client, "takeDoses");
      const remove = vi.spyOn(client, "deleteDoses");
      if (warm) {
        await button("Prime").click();
        await reads.mock.results[0]!.value;
      }
      const release = held ? client.holdNext("takeDoses") : () => {};
      try {
        await button("Take Losartana").first().click();
        await page.getByRole("button", { name: /Losartana.*Taken at/ }).click();
        if (!held) await take.mock.results[0]!.value;
        if (readFails) client.failNext("history", new Error("connection reset"));
        await button("Show sheet").click();
        if (held) {
          await expect.element(page.getByLabelText("Edit dose")).toBeInTheDocument();
          expect(button("Delete").elements()).toHaveLength(0);
        }
      } finally {
        release();
      }
      if (readFails) {
        await expect.element(button("Try again")).toBeVisible();
        expect(button("Delete").elements()).toHaveLength(0);
        await button("Try again").click();
      }
      await expect.element(button("Taken")).toHaveAttribute("aria-selected", "true");
      expect((await client.listMedicines()).find((m) => m.id === losartana.id)?.stock).toBe(9);
      await button("Delete").click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
      await expect.poll(() => remove.mock.calls.length).toBe(1);
      expect(remove.mock.calls[0]![0].doses).toEqual([
        { id: target.id, version: target.version + 1 },
      ]);
      await expect.poll(() => routerNavigations().at(-1)).toBe("back");
      expect(take).toHaveBeenCalledTimes(1);
      await expect.element(button("Undo")).not.toBeInTheDocument();
      expect(remove).toHaveBeenCalledTimes(1);
      expect((await client.listMedicines()).map((m) => m.stock)).toEqual([10, 10]);
      expect((await client.history(day)).doses).toEqual(
        original.doses.map((d) => (d.id === target.id ? { ...d, version: d.version + 2 } : d)),
      );
    },
  );

  async function showDose(
    seed: (client: LocalCapshugClient) => Promise<Dose>,
    locale: "en" | "pt-BR" = "en",
  ) {
    let doseId = "";
    return show(<DoseOnDay doseId={() => doseId} />, {
      locale,
      timeZone: () => timeZone,
      before: async (client) => {
        doseId = (await seed(client)).id;
      },
    });
  }

  test("HIS-2: 08:00 moved to 08:45 and two at once counts late, and stock follows", async () => {
    const { client } = await showDose(takenAtEight);
    await expect.element(button("Taken")).toHaveAttribute("aria-selected", "true");
    await expect.element(button("Missed")).toBeVisible();
    await expect.element(page.getByText(`Due Dec 4, 2026 at ${clock(8)}`)).toBeVisible();
    const time = pickerField("What time did you take it?");
    await expect.element(time).toHaveValue("08:00");
    await expect.element(pickerField("Taken on")).toHaveValue(day);
    await pick(time, "08:45");
    await page.getByRole("textbox", { name: "Dose" }).fill("2");
    await button("Save").click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    await expect
      .poll(() => morningOf(client))
      .toMatchObject({
        status: "taken",
        takenAt: at(4, 8, 45).toISOString(),
        timing: "late",
        amount: 2,
      });
    expect(await stock(client)).toBe(8);
  });

  test("HIS-2: Delete asks first, then gives its stock back", async () => {
    const { client } = await showDose(takenAtEight);
    expect(await stock(client)).toBe(9);
    await button("Delete").click();
    const asked = page.getByRole("alertdialog", { name: "Delete this dose of Losartana?" });
    await expect
      .element(
        asked.getByText(
          "This dose will be removed from your history. Your stock will go back up by one dose. This can't be undone.",
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Delete" }).click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    await expect.poll(() => stock(client)).toBe(10);
    expect((await client.history(day)).doses.map(({ localDue }) => localDue)).toEqual([
      `${day}T20:00`,
    ]);
  });

  test("HIS-2: in Portuguese on a 24-hour phone, time and amount change and stock follows", async () => {
    setUses24hourClock(true);
    const { client } = await showDose(takenAtEight, "pt-BR");
    await pick(pickerField("Que horas você tomou?"), "08:45");
    await page.getByRole("textbox", { name: "Dose" }).fill("1,5");
    await button("Salvar").click();
    await expect
      .poll(() => morningOf(client))
      .toMatchObject({ takenAt: at(4, 8, 45).toISOString(), timing: "late", amount: 1.5 });
    expect(await stock(client)).toBe(8.5);
  });

  test("HIS-2: in Portuguese, Apagar asks first, then gives its stock back", async () => {
    const { client } = await showDose(takenAtEight, "pt-BR");
    await button("Apagar").click();
    const asked = page.getByRole("alertdialog", { name: "Apagar esta dose de Losartana?" });
    await expect
      .element(
        asked.getByText(
          "Ela sai do seu histórico. A quantidade dessa dose volta para o estoque. Não dá para desfazer.",
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Apagar" }).click();
    await expect.poll(() => stock(client)).toBe(10);
  });

  test("deleting a dose taken today puts it back to take", async () => {
    const { client } = await showDose(async (client) => {
      const dose = await takenAtEight(client);
      vi.setSystemTime(at(4, 10));
      return dose;
    });
    await button("Delete").click();
    const asked = page.getByRole("alertdialog", { name: "Delete this dose of Losartana?" });
    await expect
      .element(
        asked.getByText(
          "This dose will be marked as not taken yet. Your stock will go back up by one dose. This can't be undone.",
        ),
      )
      .toBeVisible();
    await asked.getByRole("button", { name: "Delete" }).click();
    await expect.poll(() => morningOf(client)).toMatchObject({ status: "late", takenAt: null });
    expect(await stock(client)).toBe(10);
  });

  test("in Portuguese, deleting today's skipped dose after its time changed puts it back to take, as asked", async () => {
    const { client } = await showDose(skippedAfterMovingEveningToNoon, "pt-BR");
    await button("Apagar").click();
    const asked = page.getByRole("alertdialog", { name: "Apagar esta dose de Losartana?" });
    await expect
      .element(asked.getByText("A dose volta a ficar pendente. Não dá para desfazer."))
      .toBeVisible();
    await asked.getByRole("button", { name: "Apagar" }).click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    expect(
      (await client.history(day)).doses.map(({ localDue, status }) => [localDue, status]),
    ).toEqual([
      [`${day}T08:00`, "missed"],
      [`${day}T12:30`, "late"],
    ]);
  });

  test("HIS-3: in Portuguese on a 24-hour phone, a missed dose is corrected to taken at 09:10", async () => {
    setUses24hourClock(true);
    const { client } = await showDose(missedYesterday, "pt-BR");
    await expect.element(button("Não tomada")).toHaveAttribute("aria-selected", "true");
    await expect.element(page.getByText("Era para 4 de dez. de 2026 às 08:00")).toBeVisible();
    await expect.element(pickerField("Que horas você tomou?")).not.toBeInTheDocument();
    await button("Tomada").click();
    const time = pickerField("Que horas você tomou?");
    await expect.element(time).toHaveValue("08:00");
    await pick(time, "09:10");
    await button("Salvar").click();
    await expect.poll(() => routerNavigations().at(-1)).toBe("back");
    await expect
      .poll(() => morningOf(client))
      .toMatchObject({ status: "taken", takenAt: at(4, 9, 10).toISOString(), timing: "late" });
    expect(await stock(client)).toBe(9);
  });

  test("HIS-3: in Portuguese, a cream reads as não usada and usada, and asks when it was used", async () => {
    setUses24hourClock(true);
    const { client } = await showDose(creamMissedYesterday, "pt-BR");
    await expect.element(button("Não usada")).toHaveAttribute("aria-selected", "true");
    await button("Usada").click();
    await pick(pickerField("Que horas você usou?"), "09:10");
    await button("Salvar").click();
    await expect.poll(() => morningOf(client)).toMatchObject({ status: "taken" });
    expect(page.getByText(/tom(ar|ad[ao]|ou)/i).elements()).toHaveLength(0);
  });

  test("HIS-3: a missed dose can be marked skipped, and stock stays", async () => {
    const { client } = await showDose(missedYesterday);
    await button("Skipped").click();
    await expect.element(pickerField("What time did you take it?")).not.toBeInTheDocument();
    await button("Save").click();
    await expect.poll(() => morningOf(client)).toMatchObject({ status: "skipped" });
    expect(await stock(client)).toBe(10);
  });

  test("a time after now says to choose an earlier one and saves nothing", async () => {
    const { client } = await showDose(takenAtEight);
    const edited = vi.spyOn(client, "editDose");
    await pick(pickerField("Taken on"), "2026-12-05");
    await pick(pickerField("What time did you take it?"), "23:00");
    await button("Save").click();
    await expect
      .element(page.getByText("Choose the current time or an earlier one."))
      .toBeVisible();
    expect(edited).not.toHaveBeenCalled();
  });

  test("taken after midnight, it saves on the next day without moving back", async () => {
    const { client } = await showDose(missedYesterday);
    await button("Taken").click();
    await pick(pickerField("Taken on"), "2026-12-05");
    await pick(pickerField("What time did you take it?"), "00:30");
    await button("Save").click();
    await expect
      .poll(() => morningOf(client))
      .toMatchObject({ status: "taken", takenAt: at(5, 0, 30).toISOString() });
  });

  test("a dose changed on another device says so and reloads it", async () => {
    const { client } = await showDose(async (client) => {
      const dose = await takenAtEight(client);
      client.failNext("editDose", new CapshugApiError(409, { error: "dose_changed" }));
      return dose;
    });
    const time = pickerField("What time did you take it?");
    await pick(time, "08:45");
    await button("Save").click();
    await expect
      .element(page.getByText("This dose changed on another device. Check it and try again."))
      .toBeVisible();
    await expect.element(time).toHaveValue("08:00");
    expect(routerNavigations()).not.toContain("back");
    expect(await morningOf(client)).toMatchObject({ takenAt: at(4, 8).toISOString() });
  });

  test("a dose changed on another device while open isn't overwritten, and the form shows its new time", async () => {
    const { client } = await showDose(takenAtEight);
    const time = pickerField("What time did you take it?");
    await expect.element(time).toHaveValue("08:00");
    const opened = (await morningOf(client))!;
    await client.editDose(opened.id, {
      version: opened.version,
      takenAt: at(4, 8, 20).toISOString(),
    });
    const reads = vi.spyOn(client, "history");
    appReturns();
    await expect.poll(() => reads.mock.results.length).toBeGreaterThan(0);
    await reads.mock.results[0]!.value;
    await pick(time, "08:45");
    await button("Save").click();
    await expect
      .element(page.getByText("This dose changed on another device. Check it and try again."))
      .toBeVisible();
    await expect.element(time).toHaveValue("08:20");
    expect(routerNavigations()).not.toContain("back");
    expect(await morningOf(client)).toMatchObject({ takenAt: at(4, 8, 20).toISOString() });
  });

  test("an as-needed dose has no status to choose, only its time and amount", async () => {
    await showDose(async (client) => {
      const medicine = await addLosartana(client, "as_needed");
      vi.setSystemTime(at(4, 9));
      const { doses } = await client.takeAsNeeded(medicine.id, { id: client.newId(), amount: 1 });
      vi.setSystemTime(at(5, 10));
      return doses[0]!;
    });
    await expect.element(button("Taken")).not.toBeInTheDocument();
    await expect.element(pickerField("What time did you take it?")).toHaveValue("09:00");
    await button("Delete").click();
    await expect
      .element(
        page
          .getByRole("alertdialog", { name: "Delete this dose of Losartana?" })
          .getByText(
            "This dose will be removed from your history. Your stock will go back up by one dose. This can't be undone.",
          ),
      )
      .toBeVisible();
  });

  test("a dose deleted on another device says so and closes", async () => {
    await showDose(async (client) => {
      const dose = await takenAtEight(client);
      await client.deleteDoses({ doses: [{ id: dose.id, version: dose.version + 1 }] });
      return dose;
    });
    await expect.element(page.getByText("This dose was deleted on another device.")).toBeVisible();
    await button("Close").click();
    expect(routerNavigations().at(-1)).toBe("back");
  });
});

function DoseOnDay({ doseId }: { doseId: () => string }) {
  return <EditDoseScreen date={day} doseId={doseId()} />;
}

function Correction({ warm }: { warm: boolean }) {
  const [id, open] = useState("");
  const query = useQueryClient();
  const client = useCapshugClient();
  return (
    <>
      <TodayRoute />
      {warm ? (
        <button type="button" onClick={() => query.fetchQuery(historyQueryOptions(client, day))}>
          Prime
        </button>
      ) : null}
      <button type="button" onClick={() => open(routerNavigations().at(-1)!.split("/").at(-1)!)}>
        Show sheet
      </button>
      {id ? <EditDoseScreen date={day} doseId={id} /> : null}
    </>
  );
}
